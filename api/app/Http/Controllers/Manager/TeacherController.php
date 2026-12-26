<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Enums\TeacherScope;
use App\Http\Controllers\Controller;
use App\Http\Resources\TeacherResource;
use App\Models\DanceClass;
use App\Models\User;
use App\Rules\EmailWithDomain;
use App\Rules\PlainName;
use App\Support\Demo\DemoMode;
use App\Support\Mail\Invitations;
use App\Support\Schedule\Substitutes;
use App\Support\Schedule\Timetable;
use App\Support\Security\Audit;
use App\Support\System\Languages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * The school's teachers, in School > Teachers. A teacher logs in to see the
 * class calendar (all of it, or only their classes, as chosen here) and to
 * mark who didn't come. They get an invitation email to set their password,
 * and are deactivated, not deleted. Classes are given their teachers in the
 * class form; the teacher names typed before there were teacher accounts are
 * listed here, each ready to become an account that takes over its classes.
 */
class TeacherController extends Controller
{
    public function __construct(private readonly Invitations $invitations) {}

    public function index(): JsonResponse
    {
        $teachers = User::query()->where('role', Role::Teacher)->whereNull('erased_at')
            ->with(TeacherResource::relations())
            ->orderByDesc('active')->orderBy('name')->get();

        // Old free-text names of classes that have no teacher account yet.
        $names = DanceClass::query()->whereNotNull('teacher_name')->where('teacher_name', '!=', '')
            ->whereDoesntHave('teachers')
            ->toBase()
            ->select('teacher_name', DB::raw('count(*) as classes'))
            ->groupBy('teacher_name')->orderBy('teacher_name')->get()
            ->map(fn (object $row) => ['name' => (string) $row->teacher_name, 'classes' => (int) $row->classes]);

        return response()->json([
            'data' => TeacherResource::collection($teachers),
            'old_names' => $names,
        ]);
    }

    /** With "from_name", the new teacher takes over the classes that only had that name. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules() + [
            'from_name' => ['nullable', 'string', 'max:120'],
            'invite' => ['sometimes', 'boolean'],
        ]);
        $teacher = DB::transaction(function () use ($data) {
            $teacher = User::query()->create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'locale' => $data['locale'] ?? null,
                'teacher_scope' => $data['teacher_scope'],
                'role' => Role::Teacher,
                'password' => Str::random(40),
            ]);
            if (! empty($data['from_name'])) {
                $classes = DanceClass::query()->where('teacher_name', $data['from_name'])->whereDoesntHave('teachers')->get();
                $teacher->taughtClasses()->attach($classes->pluck('id'));
                DanceClass::query()->whereIn('id', $classes->pluck('id'))->update(['teacher_name' => null]);
            }

            return $teacher;
        }, attempts: 3);
        Audit::record('teacher_added', detail: $teacher->name);
        $sent = $request->boolean('invite', true) ? $this->invitations->send($teacher) : null;

        return response()->json(['data' => new TeacherResource($teacher->refresh()), 'invitation_sent' => $sent], 201);
    }

    /** Deactivated, the dates they took over from other teachers go back to those (Substitutes::release). */
    public function update(Request $request, User $teacher, Substitutes $substitutes): JsonResponse
    {
        $this->ensureTeacher($teacher);
        $data = DemoMode::keepAddress($teacher, $request->validate($this->rules($teacher) + ['active' => ['sometimes', 'boolean']]));
        if (array_key_exists('active', $data)) {
            // The boolean rule also lets 0, "0" and "1" through.
            $data['active'] = $request->boolean('active');
        }
        $teacher = Timetable::change(function () use ($teacher, $data, $substitutes) {
            $teacher = User::query()->findOrFail($teacher->id);
            $teacher->update($data);
            if ($teacher->wasChanged('active') && ! $teacher->active) {
                $substitutes->release($teacher);
            }

            return $teacher;
        });
        if ($teacher->wasChanged('active')) {
            Audit::record($teacher->active ? 'teacher_activated' : 'teacher_deactivated', detail: $teacher->name);
        }

        return response()->json(['data' => new TeacherResource($teacher)]);
    }

    public function invite(User $teacher): JsonResponse
    {
        $this->ensureTeacher($teacher);
        abort_unless($teacher->active, 422, __('students.inactive'));
        abort_unless($this->invitations->send($teacher), 503, __('passwords.mail_failed'));

        return response()->json(['invitation_sent' => true]);
    }

    /** @return array<string, mixed> */
    private function rules(?User $teacher = null): array
    {
        return [
            // Not sent, it stays as it is: another manager may have just changed it.
            'name' => [$teacher ? 'filled' : 'required', 'string', 'max:120', new PlainName],
            'email' => ['bail', $teacher ? 'filled' : 'required', 'email', 'max:255', new EmailWithDomain($teacher?->email), Rule::unique('users')->ignore($teacher)],
            'phone' => ['nullable', 'string', 'max:40'],
            'locale' => ['nullable', Rule::in(Languages::ALL)],
            'teacher_scope' => [$teacher ? 'filled' : 'required', Rule::enum(TeacherScope::class)],
        ];
    }

    private function ensureTeacher(User $user): void
    {
        abort_unless($user->hasRole(Role::Teacher), 404);
    }
}
