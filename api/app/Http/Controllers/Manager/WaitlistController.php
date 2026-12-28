<?php

namespace App\Http\Controllers\Manager;

use App\Enums\DanceRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\EnrolmentResource;
use App\Models\DanceClass;
use App\Models\Term;
use App\Models\User;
use App\Models\WaitlistEntry;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use App\Support\Waitlist\TermPlaces;
use App\Support\Waitlist\Waitlist;
use App\Support\Waitlist\WaitlistOverview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** Who waits for a place in a class. A manager chooses who gets it, whatever their turn. */
class WaitlistController extends Controller
{
    public function __construct(private readonly Waitlist $waitlist) {}

    /**
     * One class's list, whoever came first at the top, and its places in the
     * terms where it still has dates (those of the next one count whoever is
     * expected to go on).
     *
     * @response array{
     *   data: list<array{id: int, student: array{id: int, name: string}, role: 'leader'|'follower'|'both'|null, since: string, by_school: bool}>,
     *   terms: list<array{id: int, name: string, capacity: int|null, taken: int, free: int|null, full_for: list<'leader'|'follower'|'both'>}>
     * }
     */
    public function index(DanceClass $class, WaitlistOverview $overview): JsonResponse
    {
        ['entries' => $entries, 'terms' => $terms] = $overview->of($class);

        return response()->json([
            'data' => $entries->map($this->present(...)),
            'terms' => array_map(fn (TermPlaces $t) => [
                'id' => $t->term->id,
                'name' => $t->term->name,
                'capacity' => $t->capacity,
                'taken' => count($t->people),
                'free' => $t->free(),
                // In a partnered class, the roles without a place: each has half of them.
                'full_for' => array_column($t->fullFor(), 'value'),
            ], $terms),
        ]);
    }

    /**
     * Puts a student on the list, whether or not the class is full.
     */
    public function store(Request $request, DanceClass $class): JsonResponse
    {
        $data = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'role' => ['nullable', Rule::enum(DanceRole::class)],
        ]);
        $entry = $this->waitlist->put(User::query()->findOrFail((int) $data['user_id']), $class->load('discipline'), $data['role'] ?? null);

        return response()->json(['data' => $this->present($entry->load('user'))], 201);
    }

    /** Enrols them from the class's next date in that term, which takes them off the list. With "notify", they are told. */
    public function enrol(Request $request, WaitlistEntry $entry): JsonResponse
    {
        $data = $request->validate([
            'term_id' => ['required', 'integer', 'exists:terms,id'],
            // Empty: the one they wait with.
            'role' => ['sometimes', 'nullable', Rule::enum(DanceRole::class)],
            'notify' => ['sometimes', 'boolean'],
        ]);
        $notify = $request->boolean('notify');
        [$enrolment, $told] = $this->waitlist->enrol($entry, Term::query()->findOrFail((int) $data['term_id']), $data['role'] ?? null, $notify);

        return (new EnrolmentResource($enrolment))->additional([
            /** @var array{sent: int, mail_configured: bool}|null */
            'emails' => $notify ? ['sent' => (int) Notices::leaves($told), 'mail_configured' => SchoolMail::configured()] : null,
        ])->response()->setStatusCode(201);
    }

    /** The student is not told. */
    public function destroy(WaitlistEntry $entry): Response
    {
        $this->waitlist->leave($entry);

        return response()->noContent();
    }

    /** @return array{id: int, student: array{id: int, name: string}, role: 'leader'|'follower'|'both'|null, since: string, by_school: bool} */
    private function present(WaitlistEntry $entry): array
    {
        return [
            'id' => $entry->id,
            'student' => ['id' => $entry->user->id, 'name' => $entry->user->name],
            'role' => $entry->role?->value,
            'since' => $entry->created_at->toIso8601ZuluString(),
            'by_school' => $entry->by_school,
        ];
    }
}
