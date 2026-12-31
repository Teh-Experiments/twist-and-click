<?php

namespace App\Support\Schedule;

use App\Enums\SessionStatus;
use App\Mail\ScheduleChanged;
use App\Models\ClassScheduleChange;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/** Who is told that a weekly class has another day, time, length or room (ScheduleChanges), and what. */
class ScheduleChangeNotices
{
    public function __construct(
        private readonly SchoolClock $clock,
        private readonly SessionScheduler $scheduler,
        private readonly Notices $notices,
        private readonly ClassPage $page,
    ) {}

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
            (new ScheduleChanged($class, $before, self::times($now), $first, $off, $teaching))
                ->opening($session ? $this->page->of($session, $user, $teaching) : ($teaching ? 'teacher' : 'student/classes')),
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
        $today = $this->clock->today();
        $session = ClassSession::query()->where('dance_class_id', $class->id)->where('date', $today->toDateString())
            ->where('status', SessionStatus::Scheduled)->where('starts_at', '>', CarbonImmutable::now())->first();
        $at = $session ? $this->clock->hour($session->starts_at) : null;

        return $at === $class->timesOn($today)->starts_at ? null : $at;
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
        $gone = $this->clock->at($day, $times->starts_at)->isPast();

        return ($gone ? $day->addWeek() : $day)->toDateString();
    }
}
