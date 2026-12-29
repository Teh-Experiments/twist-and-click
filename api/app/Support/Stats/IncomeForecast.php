<?php

namespace App\Support\Stats;

use App\Models\Enrolment;
use App\Models\RenewalAnswer;
use App\Models\Term;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Support\Collection;

/**
 * Who has not renewed yet for a term to come, for Income's forecast: the
 * students of the term before it who were in class until its end (the ones
 * "Copy from another term" would copy) and have no class in the new term.
 * Whoever said they are not going on is left out. The term before may not
 * have started either: then it is who is enrolled there and who is expected.
 */
class IncomeForecast
{
    /** @var array<int, Collection<int, Enrolment>> by term id */
    private array $known = [];

    public function __construct(private readonly SessionScheduler $scheduler) {}

    /**
     * The enrolments of earlier terms expected to go on in this one; none
     * once it has started.
     *
     * @return Collection<int, Enrolment>
     */
    public function renewals(Term $term): Collection
    {
        return $this->known[$term->id] ??= $this->find($term);
    }

    /** @return Collection<int, Enrolment> */
    private function find(Term $term): Collection
    {
        $before = $this->isToCome($term) ? $this->termBefore($term) : null;
        if ($before === null) {
            return collect();
        }
        // A place given from a waiting list says nothing of their other classes (TermChange).
        $there = Enrolment::query()->where('term_id', $term->id)->get(['user_id', 'dance_class_id', 'from_waitlist']);
        $here = $there->where('from_waitlist', false)->pluck('user_id');
        $key = fn (Enrolment $e) => $e->user_id.'-'.$e->dance_class_id;
        $counted = $there->map($key)->flip();
        $leaving = RenewalAnswer::query()->where('term_id', $before->id)->where('going_on', false)->pluck('user_id');
        $out = $here->concat($leaving)->flip();

        return $this->toItsEnd($before)->concat($this->renewals($before))
            ->reject(fn (Enrolment $e) => $out->has($e->user_id) || $counted->has($key($e)))
            ->unique($key)
            ->values();
    }

    private function isToCome(Term $term): bool
    {
        return $term->starts_on->greaterThan($this->scheduler->today());
    }

    /** The term just before; one that has started and nobody was in says nothing, so the one before that. */
    private function termBefore(Term $term): ?Term
    {
        return Term::query()->where('starts_on', '<', $term->starts_on->toDateString())
            ->where(fn ($q) => $q->whereHas('enrolments')->orWhere('starts_on', '>', $this->scheduler->today()->toDateString()))
            ->orderByDesc('starts_on')->first();
    }

    /**
     * Enrolments to the term's end, of active students in active classes.
     *
     * @return Collection<int, Enrolment>
     */
    private function toItsEnd(Term $term): Collection
    {
        return Enrolment::query()->where('term_id', $term->id)->toTermEnd()
            ->whereHas('user', fn ($q) => $q->where('active', true))
            ->whereHas('danceClass', fn ($q) => $q->where('active', true))
            ->with('term.classPrices')->orderBy('id')->get()->toBase();
    }
}
