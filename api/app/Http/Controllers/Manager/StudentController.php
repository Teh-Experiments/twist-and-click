<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\StudentResource;
use App\Models\Term;
use App\Models\User;
use App\Rules\EmailWithDomain;
use App\Rules\PlainName;
use App\Support\Demo\DemoMode;
use App\Support\Enrolment\Enrolments;
use App\Support\Enrolment\ImportList;
use App\Support\Enrolment\StudentList;
use App\Support\Mail\Invitations;
use App\Support\Partners\Couples;
use App\Support\Schedule\SessionScheduler;
use App\Support\System\Languages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Student accounts. Students are never deleted, only deactivated, so their
 * history stays in the statistics.
 */
class StudentController extends Controller
{
    public function __construct(private readonly Invitations $invitations) {}

    /**
     * Every student, with their classes, the disciplines and levels of those
     * classes and their absence notices in one term: the one asked for, or
     * else the current one. In a term that has ended, every enrolment it had
     * counts; otherwise only those that have not ended yet. With the
     * disciplines each one took until the end of the term before, so the
     * list can show who has not renewed.
     */
    public function index(Request $request, SessionScheduler $scheduler, StudentList $list): AnonymousResourceCollection
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'term_id' => ['nullable', 'integer', 'exists:terms,id'],
        ]);
        $current = $scheduler->currentTerm();
        $term = $request->filled('term_id') ? Term::query()->find($request->integer('term_id')) : $current;
        $previous = $term ? $list->previousTerm($term) : null;
        $students = $list->students($term, trim((string) $request->query('search', '')), $previous);

        return StudentResource::collection($students)->additional([
            'current_term' => $current?->only(['id', 'name']),
            // The term before it, whose students the list compares with.
            'previous_term' => $previous?->only(['id', 'name']),
            // The term the figures are for: the one asked for, or the current one.
            'term' => $term?->only(['id', 'name']),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $student = User::query()->create($data + [
            'role' => Role::Student,
            // Unusable until the student sets their own password from the invitation.
            'password' => Str::random(40),
        ]);

        $sent = $request->boolean('invite', true) ? $this->invitations->send($student) : null;

        return (new StudentResource($student->refresh()))
            ->additional(['invitation_sent' => $sent])
            ->response()
            ->setStatusCode(201);
    }

    public function show(User $student, Couples $couples): StudentResource
    {
        $this->ensureStudent($student);
        $student->load([
            'enrolments' => fn ($q) => $q->with(['term', 'danceClass.discipline', 'danceClass.level', 'danceClass.room'])
                ->join('terms', 'terms.id', '=', 'enrolments.term_id')
                ->orderByDesc('terms.starts_on')
                ->select('enrolments.*'),
            'pauses' => fn ($q) => $q->orderByDesc('starts_on'),
        ]);
        $couples->attach($student->enrolments);

        return new StudentResource($student);
    }

    /**
     * Deactivating a student takes them out of their classes from the next
     * date, so they stop counting as coming. Reactivating does not enrol them
     * again: that is done by hand.
     */
    public function update(Request $request, User $student, Enrolments $enrolments): StudentResource
    {
        $this->ensureStudent($student);
        $data = DemoMode::keepAddress($student, $this->validated($request, $student));
        DB::transaction(function () use ($student, $data, $enrolments, $request) {
            $student->refresh()->update($data);
            if ($student->wasChanged('active') && ! $student->active) {
                $enrolments->stopAll($student, $request->user());
            }
        }, attempts: 3);

        return new StudentResource($student);
    }

    /**
     * Create students from a spreadsheet the app has already read. Rows
     * whose email is already in the school, or repeated in the file, are
     * skipped; so are rows without a valid name and email. Invitations are
     * sent afterwards, a few at a time (see inviteMany), so a long list does
     * not run into the hosting's time limit.
     *
     * @response JsonResponse<array{
     *   created: list<int>,
     *   skipped: list<array{row: int, email: string, reason: 'invalid'|'exists'|'duplicate'}>
     * }, 201>
     */
    public function import(Request $request): JsonResponse
    {
        $rows = $this->importRows($request);
        $locale = $request->validate(['locale' => ['nullable', Rule::in(Languages::ALL)]])['locale'] ?? null;
        // Nobody can type it: each student sets their own from the invitation. Hashed
        // once for the whole list, as hashing is slow on purpose and 500 would time out.
        $password = Hash::make(Str::random(40));

        return DB::transaction(function () use ($rows, $locale, $password) {
            $list = ImportList::read($rows);
            $created = array_map(fn (array $student) => User::query()->create($student + [
                'role' => Role::Student,
                'locale' => $locale,
                'password' => $password,
            ])->id, $list->students);

            return response()->json(['created' => $created, 'skipped' => $list->skipped], 201);
        }, attempts: 3);
    }

    /**
     * Which rows an import would skip, by the same rules, for its preview.
     *
     * @response JsonResponse<array{
     *   skipped: list<array{row: int, email: string, reason: 'invalid'|'exists'|'duplicate'}>
     * }, 200>
     */
    public function checkImport(Request $request): JsonResponse
    {
        return response()->json(['skipped' => ImportList::read($this->importRows($request))->skipped]);
    }

    /** @return array<int, array<string, mixed>> */
    private function importRows(Request $request): array
    {
        return $request->validate([
            'rows' => ['required', 'array', 'min:1', 'max:500'],
            'rows.*' => ['array'],
        ])['rows'];
    }

    /**
     * Invite several students at once (at most 20 per call). The emails go
     * through the outbox; "sent" counts those on their way.
     */
    public function inviteMany(Request $request): JsonResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:20'],
            'ids.*' => ['integer'],
        ])['ids'];

        $students = User::query()->whereIn('id', $ids)->where('role', Role::Student)->where('active', true)->get();
        $students->each(fn (User $student) => $this->invitations->queue($student));

        return response()->json(['sent' => $students->count(), 'failed' => 0]);
    }

    public function invite(User $student): JsonResponse
    {
        $this->ensureStudent($student);
        abort_unless($student->active, 422, __('students.inactive'));
        abort_unless($this->invitations->send($student), 503, __('students.mail_failed'));

        return response()->json(['invitation_sent' => true]);
    }

    private function ensureStudent(User $user): void
    {
        // Someone whose data was deleted has no page, and cannot be changed or invited.
        abort_unless($user->hasRole(Role::Student), 404);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?User $student = null): array
    {
        return $request->validate([
            // Not sent, it stays as it is: another manager may have just changed it.
            'name' => [$student ? 'filled' : 'required', 'string', 'max:120', new PlainName],
            'email' => ['bail', $student ? 'filled' : 'required', 'email', 'max:255', new EmailWithDomain($student?->email), Rule::unique('users')->ignore($student)],
            'phone' => ['nullable', 'string', 'max:40'],
            'locale' => ['nullable', Rule::in(Languages::ALL)],
            'active' => ['sometimes', 'boolean'],
        ]);
    }
}
