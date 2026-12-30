<?php

namespace App\Support\Schedule;

use App\Enums\NoticeGroup;
use App\Enums\SessionStatus;
use App\Mail\ScheduleChanged;
use App\Models\ClassScheduleChange;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Attendance\HeldSpots;
use App\Support\Enrolment\Enrolments;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Changes of a weekly class's day, time, length or room, from today or from
 * a date to come. One to come waits in class_schedule_changes: the dates
 * after it follow it at once (SessionScheduler), and the class takes it over
 * when the day arrives. Whoever is in the class can be told by email.
 */
class ScheduleChanges
{
    /** What a change is about; everything else in a class changes from its next date (HeldDates). */
    public const FIELDS = ['weekday', 'starts_at', 'duration_minutes', 'room_id'];

    /** The day applyDueOnce() last ran. */
    private const DONE = 'schedule-changes:applied';

    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly Notices $notices,
        private readonly HeldSpots $held,
        private readonly Enrolments $enrolments,
        private readonly ClassPage $page,
        private readonly HeldDates $heldDates,
    ) {}

    /**
     * Puts the new times on the class, unsaved: as its own from today on, or
     * as a change to come. A class that has not started yet has no old times
     * to keep, so the date is then its first day. Says whether anything
     * about when or where it is held changes.
     *
     * @param  array<string, mixed>  $data
     */
    public function prepare(DanceClass $class, array $data, ?CarbonImmutable $from): bool
    {
        $today = $this->scheduler->today();
        $later = $from !== null && $from->greaterThan($today) ? $from : null;
        $begun = $class->exists && ($class->starts_on === null || $class->starts_on->lessThanOrEqualTo($today));
        $class->fill($data);

        if (! $begun) {
            if ($from !== null || ! $class->exists) {
                $class->starts_on = $later;
            }

            return $class->isDirty([...self::FIELDS, 'starts_on']);
        }
        if (! $class->isDirty(self::FIELDS)) {
            return false;
        }
        // The times saved now take the place of a change that was waiting.
        $class->setRelation('scheduleChange', null);
        if ($later) {
            $class->setRelation('scheduleChange', new ClassScheduleChange($class->only(self::FIELDS) + ['from_date' => $later]));
            $class->fill(array_intersect_key($class->getOriginal(), array_flip(self::FIELDS)));
        }

        return true;
    }

    /**
     * Saves a prepared class with its change and rebuilds its dates; whoever
     * is in one that is deactivated leaves it. Returns
     * how many of its students gave back a spot they had taken in another
     * class, at an hour this one now has.
     */
    public function save(DanceClass $class, ?int $by = null): int
    {
        return DB::transaction(function () use ($class, $by) {
            $change = $class->scheduleChange;
            $this->keepToday($class);
            if ($class->exists && $class->isDirty('room_id')) {
                $this->keepRoom($class, (int) $class->getOriginal('room_id'), $this->scheduler->firstOpenDay($class->id));
            }
            $this->heldDates->keepLevel($class);
            $class->save();
            if ($class->wasChanged('active') && ! $class->active) {
                $this->enrolments->endClass($class);
            }
            if ($change === null || ! $change->exists) {
                ClassScheduleChange::query()->where('dance_class_id', $class->id)->delete();
                $change?->fill(['dance_class_id' => $class->id])->save();
            }
            $this->scheduler->syncClass($class);

            return $this->held->releaseClashes(ClassSession::query()->where('dance_class_id', $class->id)
                ->where('starts_at', '>', CarbonImmutable::now())->get()->toBase(), $by);
        });
    }

    /** The changes whose day has come become the class's own times. */
    public function applyDue(): void
    {
        $due = fn () => ClassScheduleChange::query()->where('from_date', '<=', $this->scheduler->today()->toDateString());
        if (! $due()->exists()) {
            return;
        }
        Timetable::change(fn () => $due()->with('danceClass')->get()->each(function (ClassScheduleChange $change) {
            $class = $change->danceClass;
            if ($class->room_id !== $change->room_id) {
                $this->keepRoom($class, $class->room_id, $change->from_date);
            }
            $class->update($change->only(self::FIELDS));
            $change->delete();
        }));
    }

    /** The same, once a day, while people use the app. */
    public function applyDueOnce(): void
    {
        $today = $this->scheduler->today()->toDateString();
        if (Cache::get(self::DONE) !== $today) {
            $this->applyDue();
            Cache::put(self::DONE, $today, now()->addDays(2));
        }
    }

    /**
     * The students a change from this date reaches: those in the class then
     * or later, and those with an open spot in one of its dates.
     *
     * @return Collection<int, User>
     */
    public function students(DanceClass $class, CarbonImmutable $from): Collection
    {
        $ids = Enrolment::query()->with('term')->where('dance_class_id', $class->id)
            ->whereHas('term', fn ($q) => $q->where('ends_on', '>=', $from->toDateString()))->get()
            ->filter(fn (Enrolment $e) => $e->lastDay()->greaterThanOrEqualTo($from))
            ->pluck('user_id')
            ->merge(SpotClaim::query()->active()
                ->whereHas('session', fn ($q) => $q->where('dance_class_id', $class->id)->where('date', '>=', $from->toDateString()))
                ->pluck('user_id'));

        return User::query()->whereIn('id', $ids->unique())->where('active', true)->orderBy('name')->get();
    }

    /**
     * The dates that saving a prepared class takes away (those of its old
     * weekday), read before saving it.
     *
     * @return Collection<int, ClassSession>
     */
    public function removed(DanceClass $class): Collection
    {
        return $this->scheduler->removedBy($class)->where('status', SessionStatus::Scheduled)->sortBy('starts_at')->values();
    }

    /**
     * Tells them, and the teachers with an account, also those who only
     * take over one of the dates. $before is null for a class that had not
     * started. Of the dates taken away it names those that "from Thursday"
     * does not tell: before the first new one, and those that had an hour, a
     * room or a teacher of their own, which people were told. Not to the
     * teachers who are new in the class: what they are told says when it is.
     *
     * @param  Collection<int, User>  $students
     * @param  Collection<int, ClassSession>  $removed
     * @param  array{weekday: int, starts_at: string, duration_minutes: int, room: string}|null  $before
     * @param  list<int>  $newTeachers
     * @return array{sent: int, teachers: int, mail_configured: bool}
     */
    public function notify(DanceClass $class, Collection $students, ?array $before, CarbonImmutable $from, Collection $removed, array $newTeachers = []): array
    {
        $now = $class->scheduleChange ?? $class;
        $session = $this->firstSession($class, $from);
        $first = $session?->date->toDateString() ?? $this->firstDay($now, $from);
        $off = $removed->filter(fn (ClassSession $s) => $s->date->toDateString() < $first || $s->hasOwnTimes() || $s->hasOwnTeachers())
            ->map(fn (ClassSession $s) => $s->date->toDateString())->values()->all();
        $substitutes = $removed->concat(ClassSession::query()->where('dance_class_id', $class->id)
            ->where('date', '>=', $from->toDateString())->where('starts_at', '>', CarbonImmutable::now())->has('ownTeachers')->get())
            ->flatMap(fn (ClassSession $s) => $s->ownTeachers->modelKeys());
        $teachers = User::query()->whereIn('id', $substitutes->merge($class->teachers->modelKeys())->unique()->diff($newTeachers))->where('active', true)->with('pushDevices')->get();
        Notices::hold($students, $teachers);
        $told = fn (Collection $people, bool $teaching) => $people->filter(fn (User $user) => Notices::leaves($this->notices->tell(
            $user,
            (new ScheduleChanged($class, $before, self::times($now), $first, $off))
                ->opening($session ? $this->page->of($session, $user, $teaching) : ($teaching ? 'teacher' : 'student/classes')),
            NoticeGroup::Classes, 'schedule_change',
        )))->count();

        return ['sent' => $told($students, false), 'teachers' => $told($teachers, true), 'mail_configured' => SchoolMail::configured()];
    }

    /**
     * When and where, as an email shows it.
     *
     * @return array{weekday: int, starts_at: string, duration_minutes: int, room: string}
     */
    public static function times(DanceClass|ClassScheduleChange $of): array
    {
        return ['weekday' => $of->weekday, 'starts_at' => $of->starts_at, 'duration_minutes' => $of->duration_minutes, 'room' => $of->room->name];
    }

    /** The hour of today's class, still to come, when it is not the one the weekly class now has; null when it is. */
    public function todayAt(DanceClass $class): ?string
    {
        $today = $this->scheduler->today();
        $session = ClassSession::query()->where('dance_class_id', $class->id)->where('date', $today->toDateString())
            ->where('status', SessionStatus::Scheduled)->where('starts_at', '>', CarbonImmutable::now())->first();
        $at = $session?->starts_at->setTimezone($this->scheduler->timezone())->format('H:i');

        return $at === $class->timesOn($today)->starts_at ? null : $at;
    }

    /**
     * Today's class, still to come, stays as it was when its new hour has
     * already gone by: it would count as held, with everybody in it.
     */
    private function keepToday(DanceClass $class): void
    {
        $today = $this->scheduler->today();
        $times = $class->timesOn($today);
        $session = $class->exists && $class->active && $times->weekday === $today->isoWeekday()
            ? ClassSession::query()->where('dance_class_id', $class->id)->where('date', $today->toDateString())
                ->where('starts_at', '>', CarbonImmutable::now())->first()
            : null;
        if ($session === null || $this->scheduler->placement($class, $session, $today)['starts_at']->isFuture()) {
            return;
        }
        $minutes = (int) $session->starts_at->diffInMinutes($session->ends_at);
        $room = $session->room_id ?? (int) $class->getOriginal('room_id');
        $session->update([
            'own_starts_at' => $session->starts_at->setTimezone($this->scheduler->timezone())->format('H:i'),
            'own_duration_minutes' => $minutes === $times->duration_minutes ? null : $minutes,
            'own_room_id' => $room === $times->room_id ? null : $room,
        ]);
    }

    /** Dates before the class changes room stay in the old one. */
    private function keepRoom(DanceClass $class, int $roomId, CarbonImmutable $before): void
    {
        ClassSession::query()->where('dance_class_id', $class->id)->whereNull('room_id')
            ->where('date', '<', $before->toDateString())->update(['room_id' => $roomId]);
    }

    /** The first class with the new times from a date on: today's, already over, had the old ones. */
    private function firstSession(DanceClass $class, CarbonImmutable $from): ?ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $class->id)
            ->where('date', '>=', $from->toDateString())
            ->where('starts_at', '>', CarbonImmutable::now())
            ->where('status', SessionStatus::Scheduled)
            // One with a time of its own is not at the new one.
            ->whereNull('own_starts_at')
            ->orderBy('date')->first();
    }

    /** Out of term: the first day with that weekday whose hour has not gone by. */
    private function firstDay(DanceClass|ClassScheduleChange $times, CarbonImmutable $from): string
    {
        $day = $from->addDays(($times->weekday - $from->isoWeekday() + 7) % 7);
        $gone = CarbonImmutable::parse($day->toDateString().' '.$times->starts_at, $this->scheduler->timezone())->isPast();

        return ($gone ? $day->addWeek() : $day)->toDateString();
    }
}
