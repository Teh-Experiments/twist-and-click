<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\DanceClassResource;
use App\Models\DanceClass;
use App\Models\Level;
use App\Models\Room;
use App\Support\Mail\SchoolMail;
use App\Support\Partners\Couples;
use App\Support\Schedule\ClassTeachers;
use App\Support\Schedule\RemovalImpact;
use App\Support\Schedule\RoomClashes;
use App\Support\Schedule\ScheduleChanges;
use App\Support\Schedule\SessionScheduler;
use App\Support\Schedule\Timetable;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * The weekly timetable. Saving a class rebuilds its future sessions; a new
 * day, time, length or room can hold from a later date (ScheduleChanges).
 *
 * @phpstan-type Question array{message: string, confirm_required: bool, impact: array{sessions: int, absences: int, spots: int, visitors: int, students: int, busy: int, changed: int}}
 * @phpstan-type Emails array{sent: int, teachers: int, mail_configured: bool}
 */
class DanceClassController extends Controller
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly ScheduleChanges $changes,
        private readonly RemovalImpact $impact,
        private readonly RoomClashes $rooms,
        private readonly Couples $couples,
        private readonly ClassTeachers $teachers,
    ) {}

    public function index(): JsonResponse
    {
        $this->changes->applyDue();
        $classes = DanceClass::query()
            ->with(DanceClassResource::WITH)
            ->orderBy('weekday')
            ->orderBy('starts_at')
            ->get();

        return response()->json(DanceClassResource::collection($classes));
    }

    /** Asks first when one of its teachers has another class at that hour. */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        [$class, $question] = Timetable::change(function () use ($request, $data) {
            $class = new DanceClass;
            $this->changes->prepare($class, $this->ofClass($data), $this->from($data));
            $this->rooms->refuse($class);
            if ($question = $this->unconfirmed($request, $class, $data)) {
                return [$class, $question];
            }
            $this->changes->save($class);
            $this->teachers->change($class, $data['teacher_ids'] ?? []);

            return [$class, null];
        });

        return $question ? $this->impact->ask($question)
            : response()->json(new DanceClassResource($class->refresh()->load(DanceClassResource::WITH)), 201);
    }

    /**
     * The day, time, length and room change from the date asked for (from),
     * or from today; everything else changes at once, and the dates already held stay as they were. Changing the weekday
     * or deactivating the class removes its future dates; deactivated, its
     * students leave it. When any of the dates has absence notices, taken spots or an hour of its own, or someone would have two classes at
     * once, it is only saved once the manager confirms, after seeing it. With "notify", the students
     * and teachers are told when the day, time, length or room
     * changes, and so is each teacher who is new in the class or leaves it. "spots_freed": students who gave back a spot in a class at the
     * hour this one now has. "today_at": the hour today's class keeps, if another.
     */
    public function update(Request $request, DanceClass $class): JsonResponse
    {
        $data = $this->validated($request, $class);

        $saved = Timetable::change(fn () => $this->saved($request, $class->id, $data));

        return $this->answer(...$saved);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{0: DanceClass, 1: Question|null, 2?: Emails|null, 3?: int, 4?: string|null}
     */
    private function saved(Request $request, int $id, array $data): array
    {
        $this->changes->applyDue();
        // As it is now: another manager may have just saved it.
        $class = DanceClass::query()->findOrFail($id);
        $from = $this->from($data) ?? $this->scheduler->today();
        $begun = $class->starts_on === null || $class->starts_on->lessThanOrEqualTo($this->scheduler->today());
        $before = $begun ? ScheduleChanges::times($class) : null;
        $changed = $this->changes->prepare($class, $this->ofClass($data), $this->from($data));
        $this->rooms->refuse($class);
        $this->couples->refuseAlone($class);
        if ($warning = $this->unconfirmed($request, $class, $data)) {
            return [$class, $warning];
        }

        // A class that has not started yet: from its first day.
        $from = $before === null ? $from->max($class->starts_on ?? $from) : $from;
        $students = $this->changes->students($class, $from);
        $removed = $this->changes->removed($class);
        $this->teachers->keepName($class, $data['teacher_ids'] ?? null);
        $freed = $this->changes->save($class, $request->user()->id);
        $teachers = isset($data['teacher_ids']) ? $this->teachers->change($class, $data['teacher_ids']) : ['added' => [], 'removed' => []];
        $class->refresh()->load(DanceClassResource::WITH);
        $emails = $this->tell($request, $class, $teachers, $changed
            ? fn () => $this->changes->notify($class, $students, $before, $from, $removed, $teachers['added']) : null);

        return [$class, null, $emails, $freed, $changed && $class->scheduleChange === null ? $this->changes->todayAt($class) : null];
    }

    /**
     * With "notify": the class about its new times ($times), and the teachers who are new in it or leave it.
     *
     * @param  array{added: list<int>, removed: list<int>}  $teachers
     * @param  (Closure(): Emails)|null  $times
     * @return Emails|null null when there is nothing to tell, or nobody is to be told
     */
    private function tell(Request $request, DanceClass $class, array $teachers, ?Closure $times): ?array
    {
        if (! $class->active || ! $request->boolean('notify')) {
            $this->teachers->quietly($class, $teachers);

            return null;
        }
        if ($times === null && $teachers['added'] === [] && $teachers['removed'] === []) {
            return null;
        }
        $told = $times ? $times() : ['sent' => 0, 'teachers' => 0, 'mail_configured' => SchoolMail::configured()];

        return ['teachers' => $told['teachers'] + $this->teachers->notify($class, $teachers)] + $told;
    }

    /**
     * The class as saved, or the question to answer first.
     *
     * @param  Question|null  $question
     * @param  Emails|null  $emails
     */
    private function answer(DanceClass $class, ?array $question, ?array $emails = null, int $freed = 0, ?string $todayAt = null): JsonResponse
    {
        return $question ? $this->impact->ask($question) : response()->json([
            'data' => new DanceClassResource($class),
            /** @var array{sent: int, teachers: int, mail_configured: bool}|null */
            'emails' => $emails,
            /** @var int */
            'spots_freed' => $freed,
            /** @var string|null */
            'today_at' => $todayAt,
        ]);
    }

    /** How many people a change of the class from a date reaches, before saving it. */
    public function reach(Request $request, DanceClass $class): JsonResponse
    {
        $from = $this->from($request->validate(['from' => $this->fromRule()])) ?? $this->scheduler->today();

        return response()->json([
            'students' => $this->changes->students($class, $from)->count(),
            'mail_configured' => SchoolMail::configured(),
        ]);
    }

    /** Takes back a change of day, time or room that has not arrived yet, asking first like update. */
    public function cancelChange(Request $request, DanceClass $class): JsonResponse
    {
        $saved = Timetable::change(fn () => $this->takenBack($request, $class->id));

        return $this->answer(...$saved);
    }

    /** @return array{0: DanceClass, 1: Question|null, 2?: Emails|null, 3?: int} */
    private function takenBack(Request $request, int $id): array
    {
        $this->changes->applyDue();
        $class = DanceClass::query()->findOrFail($id);
        $change = $class->scheduleChange;
        abort_if($change === null, 404);
        $before = ScheduleChanges::times($change);
        $students = $this->changes->students($class, $change->from_date);

        $class->setRelation('scheduleChange', null);
        $this->rooms->refuse($class);
        if ($warning = $this->unconfirmed($request, $class)) {
            return [$class, $warning];
        }
        $removed = $this->changes->removed($class);
        $freed = $this->changes->save($class, $request->user()->id);
        $class->refresh()->load(DanceClassResource::WITH);
        $emails = $class->active && $request->boolean('notify')
            ? $this->changes->notify($class, $students, $before, $change->from_date, $removed) : null;

        return [$class, null, $emails, $freed];
    }

    /**
     * A class with past sessions keeps its history: deactivate it instead,
     * which removes its future sessions. Asks first when it has students.
     */
    public function destroy(Request $request, DanceClass $class): JsonResponse
    {
        $hasPast = $class->sessions()->where('starts_at', '<=', CarbonImmutable::now())->exists();
        abort_if($hasPast, 422, __('school.class_has_history'));
        $question = $this->impact->delete($class, 'school.class_delete_removes', $request->boolean('confirm'));

        return $question ? $this->impact->ask($question) : response()->json(null, 204);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?DanceClass $class = null): array
    {
        $data = $request->validate([
            // Not sent, it stays as it is: another manager may have just changed it.
            'discipline_id' => [$class ? 'filled' : 'required', 'integer', 'exists:disciplines,id'],
            'level_id' => [$class ? 'filled' : 'required', 'integer', 'exists:levels,id'],
            'room_id' => [$class ? 'filled' : 'required', 'integer', 'exists:rooms,id'],
            'weekday' => [$class ? 'filled' : 'required', 'integer', 'between:1,7'],
            'starts_at' => [$class ? 'filled' : 'required', 'date_format:H:i'],
            'duration_minutes' => [$class ? 'filled' : 'required', 'integer', 'between:15,480'],
            // The old free-text name; teacher accounts (teacher_ids) take its place.
            'teacher_name' => ['nullable', 'string', 'max:120'],
            'teacher_ids' => ['sometimes', 'array', 'max:10'],
            'teacher_ids.*' => ['integer', 'distinct', Rule::exists('users', 'id')->where('role', Role::Teacher->value)->whereNull('erased_at')],
            'open_spots_blocked' => ['sometimes', 'boolean'],
            'active' => ['sometimes', 'boolean'],
            // From when: today when left out.
            'from' => $this->fromRule(),
            // Tell the students and teachers about a new day, time, length or room, and the teachers who are new or leave.
            'notify' => ['sometimes', 'boolean'],
            // Accepts what the question said (RemovalImpact::ofSaving).
            'confirm' => ['sometimes', 'boolean'],
        ]);

        $saved = ($class ? $class->replicate() : new DanceClass)->fill($this->ofClass($data));
        if (Level::query()->whereKey($saved->level_id)->value('discipline_id') !== $saved->discipline_id) {
            throw ValidationException::withMessages(['level_id' => __('school.level_wrong_discipline')]);
        }

        if ($saved->endMinute() > 24 * 60) {
            throw ValidationException::withMessages(['duration_minutes' => __('school.class_past_midnight')]);
        }

        return $data;
    }

    /** @return list<string> */
    private function fromRule(): array
    {
        return ['sometimes', 'nullable', 'date_format:Y-m-d', 'after_or_equal:'.$this->scheduler->today()->toDateString()];
    }

    /** @param  array<string, mixed>  $data */
    private function from(array $data): ?CarbonImmutable
    {
        return empty($data['from']) ? null : CarbonImmutable::parse($data['from']);
    }

    /**
     * What is the class's own: the rest is about its teachers or the saving.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function ofClass(array $data): array
    {
        return Arr::except($data, ['teacher_ids', 'from', 'notify', 'confirm']);
    }

    /**
     * What the manager must see before the class is saved, or null when it can go on.
     *
     * @param  array<string, mixed>  $data
     * @return Question|null
     */
    private function unconfirmed(Request $request, DanceClass $class, array $data = []): ?array
    {
        return $request->boolean('confirm') ? null : $this->impact->ofSaving($class, $data['teacher_ids'] ?? null);
    }
}
