<?php

namespace App\Support\Schedule;

use App\Models\ClassScheduleChange;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Support\Attendance\HeldSpots;
use App\Support\Enrolment\Enrolments;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Changes of a weekly class's day, time, length or room, from today or from
 * a date to come. One to come waits in class_schedule_changes: the dates
 * after it follow it at once (SessionScheduler), and the class takes it over
 * when the day arrives. Telling people is in ScheduleChangeNotices.
 */
class ScheduleChanges
{
    /** What a change is about; everything else in a class changes from its next date (HeldDates). */
    public const FIELDS = ['weekday', 'starts_at', 'duration_minutes', 'room_id'];

    /** The day applyDueOnce() last ran. */
    private const DONE = 'schedule-changes:applied';

    public function __construct(
        private readonly SchoolClock $clock,
        private readonly SessionScheduler $scheduler,
        private readonly HeldSpots $held,
        private readonly Enrolments $enrolments,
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
        $today = $this->clock->today();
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
        $due = fn () => ClassScheduleChange::query()->where('from_date', '<=', $this->clock->today()->toDateString());
        if (! $due()->exists()) {
            return;
        }
        TimetableLock::change(fn () => $due()->with('danceClass')->get()->each(function (ClassScheduleChange $change) {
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
        $today = $this->clock->today()->toDateString();
        if (Cache::get(self::DONE) !== $today) {
            $this->applyDue();
            Cache::put(self::DONE, $today, now()->addDays(2));
        }
    }

    /**
     * Today's class, still to come, stays as it was when its new hour has
     * already gone by: it would count as held, with everybody in it.
     */
    private function keepToday(DanceClass $class): void
    {
        $today = $this->clock->today();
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
            'own_starts_at' => $this->clock->hour($session->starts_at),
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
}
