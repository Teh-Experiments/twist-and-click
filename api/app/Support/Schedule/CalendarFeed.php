<?php

namespace App\Support\Schedule;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Attendance\Pauses;
use App\Support\Events\EventFeed;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\App;

/**
 * What a calendar link gives, from two months ago to six months ahead: a
 * student's classes and the open spots they took, or the classes a teacher
 * teaches, and the school's events. In the language set for the app.
 */
class CalendarFeed
{
    public function __construct(private readonly EventFeed $events, private readonly Pauses $pauses) {}

    /** The iCalendar file. */
    public function for(User $user): string
    {
        $school = Setting::schoolName();
        $from = CarbonImmutable::now()->subMonths(2)->toDateString();
        $to = CarbonImmutable::now()->addMonths(6)->toDateString();
        [$sessions, $away] = $user->isTeacher() ? [$this->taught($user, $from, $to), collect()] : $this->attended($user, $from, $to);
        $host = parse_url((string) config('app.url'), PHP_URL_HOST) ?: 'twist-and-click';
        $stamp = ICalendar::at(CarbonImmutable::now());

        return ICalendar::file([
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Twist and Click//'.ICalendar::text($school).'//'.strtoupper(App::getLocale()),
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            'X-WR-CALNAME:'.ICalendar::text($school),
            'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
            'X-PUBLISHED-TTL:PT6H',
            ...$sessions->flatMap(fn (ClassSession $s) => $this->lines($s, $away->contains($s->id), $school, $host, $stamp))->all(),
            ...$this->events->lines($user, $from, $to, $host, $stamp),
            'END:VCALENDAR',
        ]);
    }

    /**
     * One class date. Titles say nothing about attendance: a link that leaks
     * (through a calendar app or a proxy log) shows when the student dances,
     * not when they skipped. A reported absence (or a pause) shows as
     * tentative and free.
     *
     * @return list<string>
     */
    private function lines(ClassSession $session, bool $away, string $school, string $host, string $stamp): array
    {
        $cancelled = $session->status === SessionStatus::Cancelled;
        $title = $session->danceClass->title();

        return [
            'BEGIN:VEVENT',
            'UID:session-'.$session->id.'@'.$host,
            'DTSTAMP:'.$stamp,
            'DTSTART:'.ICalendar::at($session->starts_at),
            'DTEND:'.ICalendar::at($session->ends_at),
            'SUMMARY:'.ICalendar::text($cancelled ? __('calendar.cancelled', ['class' => $title]) : $title),
            'LOCATION:'.ICalendar::text($session->place()->name.' · '.$school),
            'STATUS:'.($cancelled ? 'CANCELLED' : ($away ? 'TENTATIVE' : 'CONFIRMED')),
            'TRANSP:'.($cancelled || $away ? 'TRANSPARENT' : 'OPAQUE'),
            'END:VEVENT',
        ];
    }

    /**
     * The dates a teacher teaches, cancelled ones included.
     *
     * @return Collection<int, ClassSession>
     */
    private function taught(User $teacher, string $from, string $to): Collection
    {
        return ClassSession::query()
            ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room'])
            ->whereBetween('date', [$from, $to])
            ->taughtBy($teacher)
            ->orderBy('starts_at')
            ->get();
    }

    /**
     * A student's classes and the open spots they took, with the ids of the
     * dates they will not come to (an absence notice or a pause).
     *
     * @return array{0: Collection<int, ClassSession>, 1: Collection<int, int>}
     */
    private function attended(User $student, string $from, string $to): array
    {
        $enrolments = Enrolment::query()->where('user_id', $student->id)->get();
        $claims = SpotClaim::query()->active()->where('user_id', $student->id)->pluck('class_session_id');
        $sessions = ClassSession::query()
            ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room'])
            ->whereBetween('date', [$from, $to])
            ->ofEnrolments($enrolments, also: $claims)
            ->orderBy('starts_at')
            ->get();

        $pauses = $this->pauses->of([$student->id]);
        $paused = $sessions->filter(fn (ClassSession $s) => ! $claims->contains($s->id)
            && Pauses::covers($pauses, $student->id, $s->date->toDateString()));
        $absences = Absence::query()->where('user_id', $student->id)
            ->whereIn('class_session_id', $sessions->pluck('id'))->pluck('class_session_id');

        return [$sessions, $absences->merge($paused->pluck('id'))];
    }
}
