<?php

namespace App\Support\Stats;

use App\Models\Enrolment;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Which of one student's enrolments are paid with a bundle instead of on
 * their own, by Income's rules (TermCharges). Couples are those there are:
 * unlike Income's forecast, none is counted because it danced last term.
 *
 * @phpstan-import-type BundleSpan from IncomeSpans
 */
final readonly class StudentBundles
{
    public function __construct(private SchoolClock $clock) {}

    /**
     * Gives each enrolment `bundled`: a bundle is charged for it, today or later.
     *
     * @param  Collection<int, Enrolment>  $enrolments  all of the student's, with their terms
     */
    public function mark(Collection $enrolments): void
    {
        $today = $this->clock->today();
        foreach ($enrolments->groupBy('term_id') as $inTerm) {
            $bundles = collect($this->bundles($inTerm, $today));
            foreach ($inTerm as $e) {
                $e->setAttribute('bundled', $bundles->contains(fn (array $b) => isset($b['classes'][$e->dance_class_id])
                    && $e->overlaps($b['first']->max($today), $b['last'])));
            }
        }
    }

    /**
     * @param  Collection<int, Enrolment>  $enrolments  one student's in one term
     * @return list<BundleSpan>
     */
    private function bundles(Collection $enrolments, CarbonImmutable $today): array
    {
        $term = $enrolments->firstOrFail()->term;
        if ($term->bundles->isEmpty() || $term->ends_on->lessThan($today)) {
            return [];
        }
        $couples = IncomeCouples::of($term);
        $stretches = $enrolments->map(fn (Enrolment $e) => OwedClass::of($e, $term))->filter()
            ->flatMap(fn (OwedClass $o) => $o->stretches($couples))
            ->filter(fn (array $stretch) => IncomeSpans::countsForBundles($stretch))->values()->all();

        // A span without a name is a class paid on its own.
        return array_values(array_filter(IncomeSpans::bundleSpans($stretches),
            fn (array $b) => $b['names'] !== [] && ! $b['last']->lessThan($today)));
    }
}
