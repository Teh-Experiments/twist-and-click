<?php

namespace App\Support\Enrolment;

use App\Enums\DanceRole;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Support\Attendance\Pauses;
use App\Support\Mail\SchoolMail;
use App\Support\Schedule\ScheduleChanges;
use Carbon\CarbonImmutable;

/**
 * What someone is told who is new in a class, or has a new partner
 * there: when and where it is, their first date and their role.
 */
class FirstClass
{
    public function __construct(private readonly Pauses $pauses) {}

    /** The next date of the class they are expected at, on that day or later, and not in a pause of theirs; null when none is left. */
    public function session(Enrolment $enrolment, ?CarbonImmutable $from = null): ?ClassSession
    {
        $pauses = $this->pauses->of([$enrolment->user_id]);

        return ClassSession::query()->where('dance_class_id', $enrolment->dance_class_id)->where('term_id', $enrolment->term_id)
            ->where('status', SessionStatus::Scheduled)->where('starts_at', '>', CarbonImmutable::now())
            ->where('date', '>=', $enrolment->firstDay()->max($from ?? $enrolment->firstDay())->toDateString())
            ->where('date', '<=', $enrolment->lastDay()->toDateString())
            ->orderBy('starts_at')->get()
            ->first(fn (ClassSession $s) => ! Pauses::covers($pauses, $enrolment->user_id, $s->date->toDateString()));
    }

    /**
     * With $from, the first day with their new partner. With $plain, for a notification instead of a Markdown email.
     *
     * @return array<string, string> each line's text by the key of its label, in the language of the email
     */
    public function lines(Enrolment $enrolment, ?string $locale, ?CarbonImmutable $from = null, bool $plain = false): array
    {
        $class = $enrolment->danceClass;
        $first = $this->session($enrolment, $from);
        // The class may have other times by then.
        $change = $class->scheduleChange;
        $times = $change !== null && $first !== null && ! $first->date->lessThan($change->from_date) ? $change : $class;

        $lines = ['mail.schedule_when' => SchoolMail::times(ScheduleChanges::times($times), $locale, $plain)];
        if ($first !== null) {
            $lines[$from === null ? 'mail.first_class' : 'mail.first_together'] = SchoolMail::when($first, $locale);
        }
        if ($enrolment->role !== null) {
            $lines['mail.your_role'] = (string) __($enrolment->role === DanceRole::Both ? 'mail.both_roles' : 'spots.roles.'.$enrolment->role->value);
        }

        return $lines;
    }
}
