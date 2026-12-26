<?php

namespace App\Support\Stats;

use App\Enums\PriceUnit;
use App\Models\Term;
use Carbon\CarbonImmutable;

/** How Income spreads prices over days, months and class dates. */
final class IncomeSpans
{
    /**
     * A student's classes priced by the term's bundles, as spans of days with
     * the same classes: each span's cost for that many classes together, the
     * option it is paid by (the one of the class they joined first, of those
     * they are in then), the classes and the bundles used. A student who joins a second class mid-term pays one
     * class's price until then and the two-class bundle after.
     *
     * @param  list<array{class: int, price: float, unit: PriceUnit, first: CarbonImmutable, last: CarbonImmutable}>  $items
     * @return list<array{0: CarbonImmutable, 1: CarbonImmutable, 2: float, 3: PriceUnit, 4: list<int>, 5: list<string>}>
     */
    public static function bundleSpans(Term $pricing, array $items): array
    {
        // Since when they are in each class: a change of role starts a new item of the same one.
        $since = collect($items)->groupBy('class')->map(fn ($mine) => $mine->min(fn ($i) => $i['first']->toDateString()));
        // Every day the set of classes can change on: a first day, or the day after a last one.
        $edges = collect($items)->flatMap(fn ($i) => [$i['first']->toDateString(), $i['last']->addDay()->toDateString()])
            ->unique()->sort()->values();
        $spans = [];
        for ($k = 0; $k < $edges->count() - 1; $k++) {
            $first = CarbonImmutable::parse($edges[$k]);
            $last = CarbonImmutable::parse($edges[$k + 1])->subDay();
            $present = collect($items)
                ->filter(fn ($i) => $i['first']->lessThanOrEqualTo($first) && $i['last']->greaterThanOrEqualTo($last))
                ->sortBy(fn ($i) => [$since[$i['class']], $i['class']])->unique('class')->values();
            $classIds = array_values(array_map(fn ($i) => $i['class'], $present->all()));
            if ($present->isNotEmpty()) {
                ['unit' => $unit, 'price' => $single] = $present[0];
                [$cost, $names] = $pricing->bundleCost(count($classIds), $unit, $single);
                $spans[] = [$first, $last, $cost, $unit, $classIds, $names];
            }
        }

        return $spans;
    }

    /**
     * A price for each class date from $first to $last, by month.
     *
     * @param  list<string>  $dates
     * @return array<int, float> month number => amount
     */
    public static function perDate(float $price, array $dates, CarbonImmutable $first, CarbonImmutable $last): array
    {
        $out = [];
        foreach ($dates as $date) {
            if ($date >= $first->toDateString() && $date <= $last->toDateString()) {
                $m = (int) substr($date, 5, 2);
                $out[$m] = ($out[$m] ?? 0.0) + $price;
            }
        }

        return $out;
    }

    /**
     * Days from $first to $last in each month of the year.
     *
     * @return array<int, int> month number => days
     */
    public static function monthDays(CarbonImmutable $first, CarbonImmutable $last, CarbonImmutable $from, CarbonImmutable $to): array
    {
        $start = $first->max($from);
        $end = $last->min($to);
        $out = [];
        while ($start->lessThanOrEqualTo($end)) {
            $monthEnd = $start->endOfMonth()->startOfDay()->min($end);
            $out[$start->month] = (int) $start->diffInDays($monthEnd) + 1;
            $start = $monthEnd->addDay();
        }

        return $out;
    }
}
