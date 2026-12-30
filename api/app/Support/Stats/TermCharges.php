<?php

namespace App\Support\Stats;

use App\Enums\PriceUnit;
use App\Enums\SessionStatus;
use App\Models\ClassPrice;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\StudentPause;
use App\Models\Term;
use App\Support\Attendance\Pauses;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * What each student of a term should pay for each class in a year, month by
 * month, by the rules in Income. Income adds it up by month, term and class,
 * and TopStudents by student.
 *
 * @phpstan-type Charge array{class: int, student: int, renews: bool, months: array<int, float>}
 */
class TermCharges
{
    /** @var Collection<int, Collection<int, StudentPause>>|null every student's, read once */
    private ?Collection $paused = null;

    public function __construct(
        private readonly IncomeForecast $forecast,
        private readonly Pauses $pauses,
    ) {}

    /**
     * The charges, and the term's row in Income's list, still without its sums.
     * `renews`: only expected, from someone who has not renewed yet.
     *
     * @return array{charges: list<Charge>, row: array<string, mixed>}
     */
    public function of(Term $term, int $year): array
    {
        $from = CarbonImmutable::create($year, 1, 1);
        $to = CarbonImmutable::create($year, 12, 31);
        $charges = [];
        $enrolments = Enrolment::query()->with('term')->where('term_id', $term->id)->get();
        $expected = $this->forecast->renewals($term);
        // A role change splits an enrolment, still one.
        $who = fn (Enrolment $e) => $e->user_id.'-'.$e->dance_class_id;
        $row = ['term' => $this->termInfo($term), 'students' => $enrolments->unique('user_id')->count(), 'enrolments' => $enrolments->unique($who)->count(), 'to_renew' => $expected->count(), 'unpriced' => [], 'enrolled' => 0.0, 'projected' => 0.0, 'plans' => [], 'bundles' => [], 'couples' => []];
        $couples = IncomeCouples::of($term);
        $couplesToRenew = IncomeCouples::renewing($expected, $enrolments, $couples);
        $days = (int) $term->starts_on->diffInDays($term->ends_on) + 1;

        $dates = null;
        $add = function (int $classId, int $userId, array $amounts, bool $renews) use (&$charges) {
            $charges[] = ['class' => $classId, 'student' => $userId, 'renews' => $renews, 'months' => $amounts];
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
                    // One class can be sure (a place already given) and the next only expected.
                    $add($classId, $userId, $amounts, array_column($items, 'renews', 'class')[$classId]);
                }
                foreach ($names as $name) {
                    $row['bundles'][$name][$userId] = true;
                }
            }
        }

        $row['unpriced'] = count($row['unpriced']);
        $row['plans'] = collect($row['plans'])->map(fn ($who, $unit) => ['price_unit' => $unit, 'students' => count($who)])->values()->all();
        // Students who pay each bundle at some point in the term.
        $row['bundles'] = collect($row['bundles'])->map(fn ($who, $name) => ['name' => $name, 'students' => count($who)])->values()->all();
        // Couples who pay the price for a couple at some point in the term.
        $row['couples'] = count($row['couples']);

        return ['charges' => $charges, 'row' => $row];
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
}
