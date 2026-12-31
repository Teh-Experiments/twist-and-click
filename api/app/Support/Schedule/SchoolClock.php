<?php

namespace App\Support\Schedule;

use App\Models\Enrolment;
use App\Models\Setting;
use App\Models\Term;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;

/**
 * What day it is at the school, in its own time zone, and which term that
 * falls in. Its twin in the web app is SchoolClockService.
 */
class SchoolClock
{
    public function timezone(): string
    {
        return Setting::loaded()->timezone ?? config('app.timezone');
    }

    /** Today's local date at the school, as a plain date (midnight UTC). */
    public function today(): CarbonImmutable
    {
        return CarbonImmutable::parse(CarbonImmutable::now($this->timezone())->toDateString());
    }

    /** That day at an hour of the school ("19:30"), in its time zone. */
    public function at(CarbonInterface $date, string $time): CarbonImmutable
    {
        return CarbonImmutable::parse($date->toDateString().' '.$time, $this->timezone());
    }

    /** What the clock on the school's wall says then ("19:30"). */
    public function hour(CarbonImmutable $instant): string
    {
        return $instant->setTimezone($this->timezone())->format('H:i');
    }

    /** The term running today, or else the next one to start, or else the last one. */
    public function currentTerm(): ?Term
    {
        return Term::current($this->today());
    }

    /** The term asked for, or else the current one; a page not found (404) without either. */
    public function termOrCurrent(int|string|null $id): Term
    {
        $term = $id === null ? $this->currentTerm() : Term::query()->find((int) $id);
        abort_if($term === null, 404);

        return $term;
    }

    /**
     * Enrolments in the current term that cover today (or the term's first or
     * last day, when today falls outside it): who is in each class right now.
     * Null when there are no terms.
     *
     * @return Builder<Enrolment>|null
     */
    public function currentEnrolments(): ?Builder
    {
        $term = $this->currentTerm();
        if (! $term) {
            return null;
        }

        return Enrolment::query()->where('enrolments.term_id', $term->id)->covering($this->referenceDay($term));
    }

    /** The day a term's numbers are taken on: today, kept inside the term. */
    public function referenceDay(Term $term): CarbonImmutable
    {
        return $this->today()->max($term->starts_on)->min($term->ends_on);
    }
}
