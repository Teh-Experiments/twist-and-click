<?php

namespace App\Support\Waitlist;

use App\Enums\DanceRole;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\RenewalAnswer;
use App\Models\Term;
use App\Support\Enrolment\ClassLimits;
use App\Support\Enrolment\TermChange;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * The places each class has left, in the term running and in the next one.
 *
 * Until the change of term is over, whoever is in a class until the end of the
 * old term still has their place in the new one, unless a manager marked that
 * they do not go on or they are enrolled there in other classes only.
 * Otherwise every class of a term nobody is enrolled in yet would have places.
 */
class Places
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly TermChange $change,
        private readonly ClassLimits $limits,
    ) {}

    /**
     * Only the terms where the class still has a date to come, the soonest first.
     *
     * @param  Collection<int, DanceClass>  $classes  with their disciplines
     * @return array<int, list<TermPlaces>> by class id
     */
    public function of(Collection $classes): array
    {
        $places = array_fill_keys($classes->pluck('id')->all(), []);
        $closing = $this->change->closing();
        $next = $closing ? $this->change->next($closing) : $this->firstTerm();
        $today = $this->scheduler->today();

        foreach (array_filter([$closing, $next]) as $term) {
            if ($term->ends_on->lessThan($today)) {
                continue;
            }
            $dates = $this->withDatesLeft($term);
            $limits = $this->limits->of($term, $classes);
            $people = $this->enrolled($term, $classes);
            $staying = $closing !== null && $term->is($next) ? $this->staying($closing, $term, $classes) : [];
            foreach ($classes as $class) {
                if ($dates->has($class->id)) {
                    $there = $people[$class->id] ?? [];
                    $expected = array_diff_key($staying[$class->id] ?? [], $there);
                    $places[$class->id][] = new TermPlaces($term, $limits[$class->id], $class->discipline->partnered, $there + $expected, array_keys($expected));
                }
            }
        }

        return $places;
    }

    /**
     * How many are expected to go on in each class of a term and are not
     * enrolled there yet: none but in the next one, until the change of term is over.
     *
     * @param  Collection<int, DanceClass>  $classes
     * @return array<int, int> by class id
     */
    public function expected(Term $term, Collection $classes): array
    {
        $closing = $this->change->closing();
        if ($closing === null || ! $this->change->next($closing)?->is($term)) {
            return [];
        }
        $there = $this->enrolled($term, $classes);

        return collect($this->staying($closing, $term, $classes))
            ->map(fn (array $people, int $class) => count(array_diff_key($people, $there[$class] ?? [])))->filter()->all();
    }

    /** Before the school's first term has started. */
    private function firstTerm(): ?Term
    {
        return Term::query()->orderBy('starts_on')->first();
    }

    /** @return Collection<int|string, int> class ids as keys */
    private function withDatesLeft(Term $term): Collection
    {
        return ClassSession::query()->where('term_id', $term->id)->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '>', CarbonImmutable::now())->distinct()->pluck('dance_class_id')->flip();
    }

    /**
     * Counted as the Enrolments page does.
     *
     * @param  Collection<int, DanceClass>  $classes
     * @return array<int, array<int, DanceRole|null>> roles by class and student
     */
    private function enrolled(Term $term, Collection $classes): array
    {
        return $this->byClass(Enrolment::query()->where('term_id', $term->id)->whereIn('dance_class_id', $classes->pluck('id'))
            ->notEndedBy($this->scheduler->referenceDay($term))
            // Whoever changes role today has two until midnight: the new one counts.
            ->orderBy('starts_on')->orderBy('id')->get());
    }

    /**
     * Whoever goes on from the old term, as far as the school knows, and is not enrolled in the new one yet
     * (but for a place from a waiting list, which leaves theirs in their other classes).
     *
     * @param  Collection<int, DanceClass>  $classes
     * @return array<int, array<int, DanceRole|null>>
     */
    private function staying(Term $old, Term $new, Collection $classes): array
    {
        return $this->byClass(Enrolment::query()->where('term_id', $old->id)->whereIn('dance_class_id', $classes->pluck('id'))->toTermEnd()
            ->whereHas('user', fn ($q) => $q->where('active', true))
            ->whereNotIn('user_id', Enrolment::query()->where('term_id', $new->id)->renewing()->select('user_id'))
            ->whereNotIn('user_id', RenewalAnswer::query()->where('term_id', $old->id)->where('going_on', false)->select('user_id'))
            ->get());
    }

    /**
     * @param  Collection<int, Enrolment>  $enrolments
     * @return array<int, array<int, DanceRole|null>>
     */
    private function byClass(Collection $enrolments): array
    {
        $people = [];
        foreach ($enrolments as $e) {
            $people[$e->dance_class_id][$e->user_id] = $e->role;
        }

        return $people;
    }
}
