<?php

namespace App\Support\Stats;

use App\Enums\PriceUnit;
use App\Models\Term;
use Carbon\CarbonImmutable;

/**
 * How TermCharges spreads prices over days, months and class dates.
 *
 * @phpstan-import-type Stretch from OwedClass
 *
 * @phpstan-type BundleSpan array{student: int, first: CarbonImmutable, last: CarbonImmutable, cost: float, unit: PriceUnit, classes: array<int, bool>, names: list<string>}
 */
final class IncomeSpans
{
    /**
     * Whether some days of a class are counted together with the student's
     * other classes: not as a couple with its own price, nor where the term
     * has no bundle for it.
     *
     * @param  Stretch  $stretch
     */
    public static function countsForBundles(array $stretch): bool
    {
        return $stretch['couple'] === null && $stretch['of']->inBundles;
    }

    /**
     * One student's classes priced by the term's bundles, as spans of days
     * with the same classes: what they cost together, the option it is paid by
     * (the one of the class they joined first, of those they are in then), the
     * classes, each with whether it is only expected, and the bundles used. A
     * student who joins a second class mid-term pays one class's price until
     * then and the two-class bundle after.
     *
     * @param  list<Stretch>  $stretches
     * @return list<BundleSpan>
     */
    public static function bundleSpans(array $stretches): array
    {
        $class = fn (array $s): int => $s['of']->enrolment->dance_class_id;
        // Since when they are in each class: a change of role starts a new stretch of the same one.
        $since = collect($stretches)->groupBy($class)->map(fn ($mine) => $mine->min(fn (array $s) => $s['first']->toDateString()));
        // Every day the set of classes can change on: a first day, or the day after a last one.
        $edges = collect($stretches)->flatMap(fn (array $s) => [$s['first']->toDateString(), $s['last']->addDay()->toDateString()])
            ->unique()->sort()->values();
        $spans = [];
        for ($k = 0; $k < $edges->count() - 1; $k++) {
            $first = CarbonImmutable::parse($edges[$k]);
            $last = CarbonImmutable::parse($edges[$k + 1])->subDay();
            $present = collect($stretches)
                ->filter(fn (array $s) => $s['first']->lessThanOrEqualTo($first) && $s['last']->greaterThanOrEqualTo($last))
                ->sortBy(fn (array $s) => [$since[$class($s)], $class($s)])->unique($class)->values();
            if ($present->isNotEmpty()) {
                $joined = $present[0]['of'];
                [$cost, $names] = $stretches[0]['of']->pricing->bundleCost($present->count(), $joined->unit, $joined->price);
                $spans[] = [
                    'student' => $joined->enrolment->user_id, 'first' => $first, 'last' => $last, 'cost' => $cost, 'unit' => $joined->unit,
                    'classes' => $present->mapWithKeys(fn (array $s) => [$class($s) => $s['of']->renews])->all(), 'names' => $names,
                ];
            }
        }

        return $spans;
    }

    /**
     * A price for each class date from $first to $last, by month of the year.
     *
     * @param  list<string>  $dates
     * @return array<int, float> month number => amount
     */
    public static function perDate(float $price, array $dates, int $year, CarbonImmutable $first, CarbonImmutable $last): array
    {
        $out = [];
        foreach ($dates as $date) {
            if ((int) substr($date, 0, 4) === $year && $date >= $first->toDateString() && $date <= $last->toDateString()) {
                $m = (int) substr($date, 5, 2);
                $out[$m] = ($out[$m] ?? 0.0) + $price;
            }
        }

        return $out;
    }

    /**
     * What the days from $first to $last owe in each month of the year.
     *
     * @return array<int, float> month number => amount
     */
    public static function perMonth(Term $term, PriceUnit $unit, float $price, int $year, CarbonImmutable $first, CarbonImmutable $last): array
    {
        $termDays = (int) $term->starts_on->diffInDays($term->ends_on) + 1;
        $day = $first->max(CarbonImmutable::create($year, 1, 1));
        $end = $last->min(CarbonImmutable::create($year, 12, 31));
        $out = [];
        while ($day->lessThanOrEqualTo($end)) {
            $monthEnd = $day->endOfMonth()->startOfDay()->min($end);
            $out[$day->month] = $unit->forDays($price, $day->startOfMonth(), (int) $day->diffInDays($monthEnd) + 1, $termDays);
            $day = $monthEnd->addDay();
        }

        return $out;
    }
}
