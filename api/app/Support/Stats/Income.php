<?php

namespace App\Support\Stats;

use App\Enums\PriceUnit;
use App\Http\Resources\ClassSummary;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;

/**
 * The income a school can expect in a year, from its prices and enrolments
 * (the app takes no payments, so this is what students should pay).
 *
 * - A term offers one or more prices (options, such as 50 a month or 140 a
 *   quarter). Each enrolment owes the option it chose, or the term's default
 *   one, at its class's own price for that option, or else the term's.
 *   Enrolments in a term with no price are counted as not priced and left
 *   out of the sums.
 * - The option says what the price is for (PriceUnit): the whole term (spread
 *   over its days), each calendar quarter or month (part of one owes its
 *   share by days), each week, or each class date held, counted in its month
 *   (not those a student is on a pause for).
 * - A student who joins or leaves mid-term owes only the days (or dates) they
 *   are in, so a role change, which splits an enrolment, still owes one price.
 * - In a term that has not started, whoever is enrolled is confirmed
 *   ("enrolled"). The students of the term before who have not renewed yet are
 *   expected to ("projected", see IncomeForecast), at the new term's prices, or
 *   the old ones if it has none. The two are never added up without saying so.
 * - Bundles: a term can price several weekly classes taken together ("2
 *   classes a week, 95 a month"). Then a student's classes at the term's
 *   price (not those with their own price, nor per class date) are counted
 *   together, day by day: the biggest bundle that fits, again for what is
 *   left, and the term's price for a class no bundle covers. The amount is
 *   shared out evenly among those classes.
 * - Couples: two students linked as partners in a class owe half each of the
 *   price for a couple, when the term (or the class, if it has its own price)
 *   has one, for the days they are linked. Such a class stays outside the
 *   bundles, like one with its own price. When only one of a couple has
 *   renewed and the other is expected to, both still count at that half.
 * - Visitors: someone who comes to a single class date pays for it in its
 *   month (see IncomeVisitors). It is confirmed, but they are not students.
 */
class Income
{
    /** A class that has brought nothing yet. */
    private const NOTHING = ['enrolled' => 0.0, 'projected' => 0.0, 'students' => [], 'months' => [], 'visitors' => 0];

    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly TermCharges $charges,
    ) {}

    /** @return array<string, mixed> */
    public function forYear(int $year): array
    {
        $from = CarbonImmutable::create($year, 1, 1);
        $to = CarbonImmutable::create($year, 12, 31);

        $months = array_fill(1, 12, ['enrolled' => 0.0, 'projected' => 0.0, 'students' => [], 'confirmed' => []]);
        $classes = [];
        $termRows = [];

        $terms = Term::query()->with(['classPrices', 'visitPrices'])
            ->where('starts_on', '<=', $to->toDateString())->where('ends_on', '>=', $from->toDateString())
            ->orderBy('starts_on')->get();

        foreach ($terms as $term) {
            ['charges' => $charges, 'row' => $row] = $this->charges->of($term, $year);
            foreach ($charges as ['class' => $classId, 'student' => $userId, 'renews' => $renews, 'months' => $amounts]) {
                $classes[$classId] ??= self::NOTHING;
                foreach ($amounts as $m => $amount) {
                    [$enrolled, $projected] = $renews ? [0.0, $amount] : [$amount, 0.0];
                    $months[$m] = [
                        'enrolled' => $months[$m]['enrolled'] + $enrolled,
                        'projected' => $months[$m]['projected'] + $projected,
                        'students' => $months[$m]['students'] + [$userId => true],
                        'confirmed' => $months[$m]['confirmed'] + ($renews ? [] : [$userId => true]),
                    ];
                    $classes[$classId]['enrolled'] += $enrolled;
                    $classes[$classId]['projected'] += $projected;
                    $classes[$classId]['students'][$userId] = true;
                    $classes[$classId]['months'][$m] ??= ['enrolled' => 0.0, 'projected' => 0.0];
                    $classes[$classId]['months'][$m]['enrolled'] += $enrolled;
                    $classes[$classId]['months'][$m]['projected'] += $projected;
                    $row['enrolled'] += $enrolled;
                    $row['projected'] += $projected;
                }
            }
            ['charges' => $visits, 'visitors' => $row['visitors']] = IncomeVisitors::of($term, $year);
            foreach ($visits as ['class' => $classId, 'month' => $m, 'amount' => $amount]) {
                $classes[$classId] ??= self::NOTHING;
                $classes[$classId]['months'][$m] ??= ['enrolled' => 0.0, 'projected' => 0.0];
                $classes[$classId]['months'][$m]['enrolled'] += $amount;
                $classes[$classId]['enrolled'] += $amount;
                $classes[$classId]['visitors']++;
                $months[$m] = ['enrolled' => $months[$m]['enrolled'] + $amount] + $months[$m];
                $row['enrolled'] += $amount;
            }
            $row['enrolled'] = round($row['enrolled'], 2);
            $row['projected'] = round($row['projected'], 2);
            $termRows[] = $row;
        }

        $byDiscipline = IncomeDisciplines::of($classes, $year);

        return [
            'year' => $year,
            'years' => $this->years($year),
            'months' => collect($months)->map(fn ($r, $m) => [
                'month' => sprintf('%d-%02d', $year, $m),
                'enrolled' => round($r['enrolled'], 2),
                'projected' => round($r['projected'], 2),
                'students' => count($r['students']),
                // Of them, those enrolled already; the rest have not renewed yet.
                'confirmed' => count($r['confirmed']),
                // Its income per discipline, only those with any.
                'disciplines' => $byDiscipline['months'][$m] ?? [],
            ])->values(),
            // Summed before rounding, so cents do not drift.
            'totals' => [
                'enrolled' => round(array_sum(array_column($months, 'enrolled')), 2),
                'projected' => round(array_sum(array_column($months, 'projected')), 2),
                // Students who owe something in any of its months.
                'students' => count(array_replace(...array_column($months, 'students'))),
            ],
            'terms' => $termRows,
            'classes' => $this->classRows($classes),
            // Every discipline, in a fixed order (so each keeps its colour), with its year.
            'disciplines' => $byDiscipline['disciplines'],
        ];
    }

    /**
     * The years any term touches, and always the one asked for and this one.
     *
     * @return list<int>
     */
    private function years(int $year): array
    {
        $first = Term::query()->min('starts_on');
        $last = Term::query()->max('ends_on');
        $now = $this->scheduler->today()->year;
        $low = min($year, $now, $first ? (int) substr($first, 0, 4) : $now);
        $high = max($year, $now, $last ? (int) substr($last, 0, 4) : $now);

        return range($low, $high);
    }

    /**
     * Each class's income in the year, most first.
     *
     * @param  array<int, array{enrolled: float, projected: float, students: array<int, true>, months: array<int, array<string, float>>, visitors: int}>  $classes
     * @return list<array<string, mixed>>
     */
    private function classRows(array $classes): array
    {
        $models = DanceClass::query()->with(['discipline', 'level', 'room'])->whereIn('id', array_keys($classes))->get()->keyBy('id');

        return collect($classes)->map(fn ($r, $id) => [
            'class' => ClassSummary::of($models[$id]),
            'enrolled' => round($r['enrolled'], 2),
            'projected' => round($r['projected'], 2),
            'students' => count($r['students']),
            // Who came to a single class and paid for it, not among the students.
            'visitors' => $r['visitors'],
        ])->sortByDesc(fn ($r) => $r['enrolled'] + $r['projected'])->values()->all();
    }
}
