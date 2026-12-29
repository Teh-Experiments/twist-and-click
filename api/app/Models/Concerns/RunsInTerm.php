<?php

namespace App\Models\Concerns;

use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\Term;
use Carbon\CarbonImmutable;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Builder;

/**
 * Something in a class that runs between two dates inside its term (an
 * enrolment, a couple). An empty starts_on means from the start of the term; an empty
 * ends_on, until its end.
 *
 * @property int $dance_class_id
 * @property int $term_id
 * @property ?CarbonImmutable $starts_on
 * @property ?CarbonImmutable $ends_on
 * @property Term $term
 */
trait RunsInTerm
{
    /**
     * Rows that include a local date.
     *
     * @param  Builder<self>  $query
     */
    public function scopeCovering(Builder $query, DateTimeInterface|string $date): void
    {
        $day = $date instanceof DateTimeInterface ? $date->format('Y-m-d') : $date;
        $query->where(fn ($q) => $q->whereNull($query->qualifyColumn('starts_on'))->orWhere($query->qualifyColumn('starts_on'), '<=', $day))
            ->where(fn ($q) => $q->whereNull($query->qualifyColumn('ends_on'))->orWhere($query->qualifyColumn('ends_on'), '>=', $day));
    }

    /**
     * Rows that have not ended before a local date (running then, or starting later).
     *
     * @param  Builder<self>  $query
     */
    public function scopeNotEndedBy(Builder $query, DateTimeInterface|string $date): void
    {
        $day = $date instanceof DateTimeInterface ? $date->format('Y-m-d') : $date;
        $query->where(fn ($q) => $q->whereNull($query->qualifyColumn('ends_on'))->orWhere($query->qualifyColumn('ends_on'), '>=', $day));
    }

    /**
     * Rows that run until the end of their term.
     *
     * @param  Builder<self>  $query
     */
    public function scopeToTermEnd(Builder $query): void
    {
        $query->whereNull($query->qualifyColumn('ends_on'));
    }

    /** Does it include a local date? Dates outside the term are the term's concern. */
    public function covers(DateTimeInterface|string $date): bool
    {
        $day = $date instanceof DateTimeInterface ? $date->format('Y-m-d') : $date;

        return ($this->starts_on === null || $this->starts_on->toDateString() <= $day)
            && ($this->ends_on === null || $this->ends_on->toDateString() >= $day);
    }

    /** Is this date one of its class's, in its term and between its days? */
    public function includes(ClassSession $session): bool
    {
        return $this->dance_class_id === $session->dance_class_id
            && $this->term_id === $session->term_id
            && $this->covers($session->date);
    }

    /** The first day it counts, given its term. */
    public function firstDay(): CarbonImmutable
    {
        return $this->starts_on ?? $this->term->starts_on;
    }

    /** The last day it counts, given its term. */
    public function lastDay(): CarbonImmutable
    {
        return $this->ends_on ?? $this->term->ends_on;
    }

    /** Does it share a day with these, inside the same term? */
    public function overlaps(CarbonImmutable $from, CarbonImmutable $to): bool
    {
        return $this->firstDay()->toDateString() <= $to->toDateString()
            && $this->lastDay()->toDateString() >= $from->toDateString();
    }

    /** Was a class held on a day it covers, before the given one? A cancelled date is none. */
    public function hadClassBefore(CarbonImmutable $day): bool
    {
        return ClassSession::query()
            ->where('dance_class_id', $this->dance_class_id)
            ->where('term_id', $this->term_id)
            ->where('date', '>=', $this->firstDay()->toDateString())
            ->where('date', '<', $day->toDateString())
            ->where('status', SessionStatus::Scheduled)
            ->exists();
    }
}
