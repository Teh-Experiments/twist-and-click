<?php

namespace App\Support\Schedule;

use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Support\Mail\SchoolMail;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

/** One class at a time in a room: whether a weekly class can have the times and room about to be saved. */
class RoomClashes
{
    public function __construct(private readonly SessionScheduler $scheduler) {}

    /** Refuses a prepared class when another active one is in its room at the same time, now or from the date of a change. */
    public function refuse(DanceClass $class): void
    {
        if (! $class->active) {
            return;
        }
        $others = DanceClass::query()->with(['discipline', 'level', 'scheduleChange'])
            ->where('active', true)
            ->when($class->exists, fn ($q) => $q->whereKeyNot($class->id))
            ->get();
        foreach ($others as $other) {
            $time = ClassTimes::clash($class, $other, sameRoom: true, from: $this->scheduler->today()->toDateString());
            if ($time !== null) {
                throw ValidationException::withMessages(['room_id' => __('school.room_busy', ['time' => $time, 'class' => $other->title()])]);
            }
        }
        $this->refuseDateClash($class);
        $this->refuseOwnDateClash($class);
    }

    /** The same with the dates of other classes that a manager moved into the room, for that day only. */
    private function refuseDateClash(DanceClass $class): void
    {
        $today = $this->scheduler->today();
        $off = ClassSession::query()->where('dance_class_id', $class->id ?? 0)->where('date', '>=', $today->toDateString())
            ->where(fn ($q) => $q->where('status', SessionStatus::Cancelled)->orWhere->moved())
            ->get()->map(fn (ClassSession $s) => $s->date->toDateString())->flip();
        $moved = ClassSession::query()->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'room'])
            ->where('dance_class_id', '!=', $class->id ?? 0)->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '>', CarbonImmutable::now())->moved()->orderBy('starts_at')->get();
        foreach ($moved as $date) {
            $times = $class->timesOn($date->date);
            // Not on a day this class has other times itself, or none.
            if ($times->weekday !== $date->date->isoWeekday() || $times->room_id !== $date->place()->id || $off->has($date->date->toDateString())
                || $class->starts_on?->greaterThan($date->date)) {
                continue;
            }
            $start = $date->date->shiftTimezone($this->scheduler->timezone())->setTimeFromTimeString($times->starts_at);
            if ($start->lessThan($date->ends_at) && $start->addMinutes($times->duration_minutes)->greaterThan($date->starts_at)) {
                $this->busyOn($date);
            }
        }
    }

    /**
     * And the dates of this class with a time or a room of their own: what
     * they don't have of their own, they take from the class.
     */
    private function refuseOwnDateClash(DanceClass $class): void
    {
        $own = ClassSession::query()->where('dance_class_id', $class->id ?? 0)->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '>', CarbonImmutable::now())->moved()->orderBy('starts_at')->get();
        foreach ($own as $date) {
            if ($class->timesOn($date->date)->weekday !== $date->date->isoWeekday()) {
                continue; // this date goes
            }
            $new = $this->scheduler->placement($class, $date, $date->date);
            $other = ClassSession::query()->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'room'])
                ->where('dance_class_id', '!=', $class->id)->where('date', $date->date->toDateString())
                ->where('status', SessionStatus::Scheduled)
                ->where('starts_at', '<', $new['ends_at'])->where('ends_at', '>', $new['starts_at'])
                ->get()->first(fn (ClassSession $s) => $s->place()->id === ($new['room_id'] ?? $class->room_id));
            if ($other) {
                $this->busyOn($other);
            }
        }
    }

    private function busyOn(ClassSession $date): never
    {
        throw ValidationException::withMessages(['room_id' => __('school.room_busy_on', [
            'date' => SchoolMail::day($date->date, null, 'D MMMM'),
            'time' => $date->starts_at->setTimezone($this->scheduler->timezone())->format('H:i'),
            'class' => $date->danceClass->title(),
        ])]);
    }
}
