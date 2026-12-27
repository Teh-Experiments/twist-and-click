<?php

namespace App\Support\Stats;

use App\Enums\PriceUnit;
use App\Enums\SessionStatus;
use App\Http\Resources\ClassSummary;
use App\Models\ClassPrice;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\StudentPause;
use App\Models\Term;
use App\Support\Attendance\Pauses;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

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
 */
class Income
{
    /** @var Collection<int, Collection<int, StudentPause>>|null every student's, read once */
    private ?Collection $paused = null;

    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly IncomeForecast $forecast,
        private readonly Pauses $pauses,
    ) {}

    /** @return array<string, mixed> */
    public function forYear(int $year): array
    {
        $from = CarbonImmutable::create($year, 1, 1);
        $to = CarbonImmutable::create($year, 12, 31);

        $months = array_fill(1, 12, ['enrolled' => 0.0, 'projected' => 0.0, 'students' => [], 'confirmed' => []]);
        $classes = [];
        $termRows = [];

        $terms = Term::query()->with('classPrices')
            ->where('starts_on', '<=', $to->toDateString())->where('ends_on', '>=', $from->toDateString())
            ->orderBy('starts_on')->get();

        foreach ($terms as $term) {
            $enrolments = Enrolment::query()->with('term')->where('term_id', $term->id)->get();
            $expected = $this->forecast->renewals($term);
            // A role change splits an enrolment, still one.
            $who = fn (Enrolment $e) => $e->user_id.'-'.$e->dance_class_id;
            $row = ['term' => $this->termInfo($term), 'students' => $enrolments->unique('user_id')->count(), 'enrolments' => $enrolments->unique($who)->count(), 'to_renew' => $expected->count(), 'unpriced' => [], 'enrolled' => 0.0, 'projected' => 0.0, 'plans' => [], 'bundles' => [], 'couples' => []];
            $couples = IncomeCouples::of($term);
            $couplesToRenew = IncomeCouples::renewing($expected, $enrolments, $couples);
            $days = (int) $term->starts_on->diffInDays($term->ends_on) + 1;

            $dates = null;
            // What a class owes in each month, to the months, the class and the term.
            $add = function (int $classId, int $userId, array $amounts, bool $renews) use (&$months, &$classes, &$row) {
                $classes[$classId] ??= ['enrolled' => 0.0, 'projected' => 0.0, 'students' => [], 'months' => []];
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
            };
            // Per student, the classes their term's bundles price together.
            $bundled = [];

            foreach ($enrolments->concat($expected) as $e) {
                // Somebody of an earlier term, expected for all of this one.
                $renews = $e->term_id !== $term->id;
                // Whose prices apply: this term's, or those they pay now when it has none.
                $pricing = $renews && $term->prices->isEmpty() ? $e->term : $term;
                [$price, $unit, $own, $forTwo] = $this->priceOf($pricing, $e) ?? [null, null, false, null];
                $first = $renews ? $term->starts_on : $e->firstDay();
                $last = $renews ? $term->ends_on : $e->lastDay();
                if ($price === null) {
                    $row['unpriced'][$who($e)] = true;

                    continue;
                }
                // How many pay each option.
                $row['plans'][$unit->value][$who($e)] = true;
                $inBundle = ! $own && $unit !== PriceUnit::Lesson && $pricing->bundles->contains(fn ($b) => $b->price_unit === $unit);
                // With a price for couples, the days with a partner and those alone apart.
                foreach ($forTwo === null ? [[$first, $last, null]] : ($renews || ! $couples->have($e) ? $couplesToRenew : $couples)->split($e, $first, $last) as [$since, $until, $couple]) {
                    if ($couple === null && $inBundle) {
                        $bundled[$e->user_id][] = ['pricing' => $pricing, 'renews' => $renews, 'class' => $e->dance_class_id, 'price' => $price, 'unit' => $unit, 'first' => $since, 'last' => $until];

                        continue;
                    }
                    if ($couple !== null) {
                        $row['couples'][$couple] = true;
                    }
                    $each = $couple === null ? $price : $forTwo / 2;
                    $add($e->dance_class_id, $e->user_id, $unit === PriceUnit::Lesson
                        ? IncomeSpans::perDate($each, $this->withoutPauses(($dates ??= $this->classDates($term))[$e->dance_class_id] ?? [], $e->user_id), $since->max($from), $until->min($to))
                        : collect(IncomeSpans::monthDays($since, $until, $from, $to))
                            ->map(fn (int $n, int $m) => $unit->forDays($each, CarbonImmutable::create($year, $m, 1), $n, $days))->all(), $renews);
                }
            }

            foreach ($bundled as $userId => $items) {
                foreach (IncomeSpans::bundleSpans($items[0]['pricing'], $items) as [$first, $last, $cost, $unit, $classIds, $names]) {
                    // The bundle's price is shared out evenly among the classes it covers.
                    $share = $cost / count($classIds);
                    $amounts = collect(IncomeSpans::monthDays($first, $last, $from, $to))
                        ->map(fn (int $n, int $m) => $unit->forDays($share, CarbonImmutable::create($year, $m, 1), $n, $days))->all();
                    foreach ($classIds as $classId) {
                        $add($classId, $userId, $amounts, $items[0]['renews']);
                    }
                    foreach ($names as $name) {
                        $row['bundles'][$name][$userId] = true;
                    }
                }
            }

            $row['unpriced'] = count($row['unpriced']);
            $row['enrolled'] = round($row['enrolled'], 2);
            $row['projected'] = round($row['projected'], 2);
            $row['plans'] = collect($row['plans'])->map(fn ($who, $unit) => ['price_unit' => $unit, 'students' => count($who)])->values()->all();
            // Students who pay each bundle at some point in the term.
            $row['bundles'] = collect($row['bundles'])->map(fn ($who, $name) => ['name' => $name, 'students' => count($who)])->values()->all();
            // Couples who pay the price for a couple at some point in the term.
            $row['couples'] = count($row['couples']);
            $termRows[] = $row;
        }

        // Quarters and the year are summed before rounding, so cents do not drift.
        $sum = fn (array $rows) => [
            'enrolled' => round(array_sum(array_column($rows, 'enrolled')), 2),
            'projected' => round(array_sum(array_column($rows, 'projected')), 2),
        ];

        $byDiscipline = IncomeDisciplines::of($classes);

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
            'quarters' => collect(array_chunk($months, 3))->map(fn ($rows, $i) => ['quarter' => $i + 1] + $sum($rows) + [
                // Students who owe something in any of its months.
                'students' => count(array_replace(...array_column($rows, 'students'))),
            ])->values(),
            'totals' => $sum($months) + ['students' => count(array_replace(...array_column($months, 'students')))],
            'terms' => $termRows,
            'classes' => $this->classRows($classes),
            // Every discipline, in a fixed order (so each keeps its colour), with its year.
            'disciplines' => $byDiscipline['disciplines'],
        ];
    }

    /**
     * What an enrolment pays in a term: the option it chose (or the default),
     * at its class's own price for it or else the term's, with what it is for,
     * whether the class has its own price, and what a couple pays together.
     *
     * @return array{0: float, 1: PriceUnit, 2: bool, 3: ?float}|null
     */
    private function priceOf(Term $term, Enrolment $e): ?array
    {
        $option = $term->optionFor($e->price_unit);
        if ($option === null) {
            return null;
        }
        $own = $term->classPrices->first(fn (ClassPrice $p) => $p->dance_class_id === $e->dance_class_id && $p->price_unit === $option->price_unit);

        return [($own ?? $option)->price, $option->price_unit, $own !== null, ($own ?? $option)->couple_price];
    }

    /**
     * The term's class dates still on (not cancelled), per weekly class.
     *
     * @return array<int, list<string>> class id => YYYY-MM-DD dates
     */
    private function classDates(Term $term): array
    {
        return ClassSession::query()->where('term_id', $term->id)
            ->where('status', SessionStatus::Scheduled->value)
            ->get(['dance_class_id', 'date'])
            ->groupBy('dance_class_id')
            ->map(fn ($rows) => $rows->map(fn (ClassSession $s) => $s->date->toDateString())->values()->all())
            ->all();
    }

    /**
     * The dates a student is not on a pause for.
     *
     * @param  list<string>  $dates
     * @return list<string>
     */
    private function withoutPauses(array $dates, int $userId): array
    {
        $pauses = $this->paused ??= $this->pauses->all();

        return array_values(array_filter($dates, fn (string $date) => ! Pauses::covers($pauses, $userId, $date)));
    }

    /** @return array<string, mixed> */
    private function termInfo(Term $term): array
    {
        return [
            'id' => $term->id,
            'name' => $term->name,
            'starts_on' => $term->starts_on->toDateString(),
            'ends_on' => $term->ends_on->toDateString(),
            'price_unit' => $term->price_unit,
            'prices' => $term->prices,
            'bundles' => $term->bundleOffers(),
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
     * @param  array<int, array{enrolled: float, projected: float, students: array<int, true>, months: array<int, array<string, float>>}>  $classes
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
        ])->sortByDesc(fn ($r) => $r['enrolled'] + $r['projected'])->values()->all();
    }
}
