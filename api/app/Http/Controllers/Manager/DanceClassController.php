<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\DanceClassResource;
use App\Models\DanceClass;
use App\Models\Level;
use App\Models\Room;
use App\Rules\PersonRules;
use App\Support\Mail\SchoolMail;
use App\Support\Schedule\ClassEdit;
use App\Support\Schedule\ClassEdited;
use App\Support\Schedule\RemovalImpact;
use App\Support\Schedule\ScheduleChangeNotices;
use App\Support\Schedule\ScheduleChanges;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\Timetable;
use App\Support\System\AskFirst;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

/**
 * The weekly timetable. Saving a class rebuilds its future sessions; a new
 * day, time, length or room can hold from a later date (ScheduleChanges).
 */
class DanceClassController extends Controller
{
    public function __construct(
        private readonly SchoolClock $clock,
        private readonly ScheduleChanges $changes,
        private readonly ClassEdit $edit,
        private readonly RemovalImpact $impact,
    ) {}

    public function index(): JsonResponse
    {
        $this->changes->applyDue();
        $classes = DanceClass::query()
            ->with(DanceClassResource::WITH)
            ->orderBy('weekday')
            ->orderBy('starts_at')
            ->get();

        return response()->json(['data' => DanceClassResource::collection($classes)]);
    }

    /** Asks first when one of its teachers has another class at that hour. */
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $added = $this->edit->add($this->ofClass($data), $data['teacher_ids'] ?? [], $this->from($data), $request->boolean('confirm'));

        return $added->question ? AskFirst::about($added->question)
            : response()->json(['data' => new DanceClassResource($added->class->refresh()->load(DanceClassResource::WITH))], 201);
    }

    /**
     * The day, time, length and room change from the date asked for (from),
     * or from today; everything else changes at once, and the dates already
     * held stay as they were. Changing the weekday or deactivating the class
     * removes its future dates; deactivated, its students leave it. When any of
     * the dates has absence notices, taken spots or an hour of its own, or
     * someone would have two classes at once, it is only saved once the manager
     * confirms, after seeing it. With "notify", the students and teachers are
     * told when the day, time, length or room changes, and so is each teacher
     * who is new in the class or leaves it.
     */
    public function update(Request $request, DanceClass $class): JsonResponse
    {
        $data = $this->validated($request, $class);

        return $this->answer($this->edit->change($class->id, $this->ofClass($data), $data['teacher_ids'] ?? null, $this->from($data),
            $request->boolean('confirm'), $request->boolean('notify'), $request->user()));
    }

    /** Takes back a change of day, time or room that has not arrived yet, asking first like update. */
    public function cancelChange(Request $request, DanceClass $class): JsonResponse
    {
        return $this->answer($this->edit->takeBack($class->id, $request->boolean('confirm'), $request->boolean('notify'), $request->user()));
    }

    /** The class as saved, or the question to answer first. */
    private function answer(ClassEdited $edited): JsonResponse
    {
        return $edited->question ? AskFirst::about($edited->question) : response()->json([
            'data' => new DanceClassResource($edited->class),
            /** @var array{sent: int, teachers: int, mail_configured: bool}|null */
            'emails' => $edited->emails,
            /** @var int */
            'spots_freed' => $edited->spotsFreed,
            /** @var string|null */
            'today_at' => $edited->todayAt,
        ]);
    }

    /** How many people a change of the class from a date reaches, before saving it. */
    public function reach(Request $request, DanceClass $class, ScheduleChangeNotices $notices): JsonResponse
    {
        $from = $this->from($request->validate(['from' => $this->fromRule()])) ?? $this->clock->today();

        return response()->json([
            'students' => $notices->students($class, $from)->count(),
            'mail_configured' => SchoolMail::configured(),
        ]);
    }

    /**
     * A class with past sessions keeps its history: deactivate it instead,
     * which removes its future sessions. Asks first when it has students.
     */
    public function destroy(Request $request, DanceClass $class): Response|JsonResponse
    {
        $hasPast = $class->sessions()->where('starts_at', '<=', CarbonImmutable::now())->exists();
        abort_if($hasPast, 422, __('school.class_has_history'));
        $confirmed = $request->boolean('confirm');
        $question = Timetable::change(function () use ($confirmed, $class) {
            $class = DanceClass::query()->findOrFail($class->id);
            $question = $confirmed ? null : $this->impact->ofDeleting($class, 'school.class_delete_removes');
            if ($question === null) {
                $class->delete();
            }

            return $question;
        });

        return $question ? AskFirst::about($question) : response()->noContent();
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
            'teacher_ids.*' => [...PersonRules::teacher(), 'distinct'],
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
        return ['sometimes', 'nullable', 'date_format:Y-m-d', 'after_or_equal:'.$this->clock->today()->toDateString()];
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
}
