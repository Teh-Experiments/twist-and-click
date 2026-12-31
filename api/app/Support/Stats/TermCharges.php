<?php

namespace App\Support\Stats;

use App\Enums\PriceUnit;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\StudentPause;
use App\Models\Term;
use App\Support\Attendance\Pauses;
use Illuminate\Support\Collection;

/**
 * What each student of a term should pay for each class in a year, month by
 * month. Income adds it up by month, term and class, and TopStudents by student.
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
 *
 * The steps: what each enrolment owes (OwedClass), in which stretches of days,
 * alone, in a couple (IncomeCouples) or in a bundle (IncomeSpans), and that
 * spread over the months.
 *
 * `renews`: only expected, from someone who has not renewed yet.
 *
 * @phpstan-type Charge array{class: int, student: int, renews: bool, months: array<int, float>}
 *
 * @phpstan-import-type Stretch from OwedClass
 * @phpstan-import-type BundleSpan from IncomeSpans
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
     *
     * @return array{charges: list<Charge>, row: array<string, mixed>}
     */
    public function of(Term $term, int $year): array
    {
        $enrolments = Enrolment::query()->with('term')->where('term_id', $term->id)->get();
        $expected = $this->forecast->renewals($term);
        $all = $enrolments->toBase()->concat($expected);
        $owes = $all->map(fn (Enrolment $e) => OwedClass::of($e, $term));
        $owed = $owes->filter()->values();
        // A role change splits an enrolment, still one.
        $who = fn (Enrolment $e) => $e->user_id.'-'.$e->dance_class_id;

        $couples = IncomeCouples::of($term);
        $toRenew = IncomeCouples::renewing($expected, $enrolments, $couples);
        $stretches = $owed->flatMap(fn (OwedClass $o) => $o->stretches($o->renews || ! $couples->have($o->enrolment) ? $toRenew : $couples));
        [$together, $alone] = $stretches->partition(fn (array $stretch) => IncomeSpans::countsForBundles($stretch));
        $bundles = $together->groupBy(fn (array $s) => $s['of']->enrolment->user_id)
            ->flatMap(fn (Collection $mine) => IncomeSpans::bundleSpans($mine->values()->all()));

        return [
            'charges' => [...$this->chargesAlone($term, $year, $alone), ...$this->chargesOfBundles($term, $year, $bundles)],
            'row' => [
                'term' => $this->termInfo($term),
                'students' => $enrolments->unique('user_id')->count(),
                'enrolments' => $enrolments->unique($who)->count(),
                'to_renew' => $expected->count(),
                'unpriced' => $all->filter(fn (Enrolment $e, int $i) => $owes[$i] === null)->unique($who)->count(),
                'enrolled' => 0.0,
                'projected' => 0.0,
                // How many pay each option.
                'plans' => $owed->groupBy(fn (OwedClass $o) => $o->unit->value)
                    ->map(fn (Collection $mine, string $unit) => ['price_unit' => $unit, 'students' => $mine->unique(fn (OwedClass $o) => $who($o->enrolment))->count()])->values()->all(),
                // Students who pay each bundle at some point in the term.
                'bundles' => $bundles->flatMap(fn (array $b) => array_map(fn (string $name) => ['name' => $name, 'student' => $b['student']], $b['names']))
                    ->groupBy('name')->map(fn (Collection $mine, string $name) => ['name' => $name, 'students' => $mine->unique('student')->count()])->values()->all(),
                // Couples who pay the price for a couple at some point in the term.
                'couples' => $stretches->pluck('couple')->filter()->unique()->count(),
            ],
        ];
    }

    /**
     * Classes paid each on its own, half each by a couple.
     *
     * @param  Collection<int, Stretch>  $stretches
     * @return list<Charge>
     */
    private function chargesAlone(Term $term, int $year, Collection $stretches): array
    {
        $dates = $stretches->contains(fn (array $s) => $s['of']->unit === PriceUnit::Lesson) ? $this->classDates($term) : [];

        return $stretches->map(function (array $s) use ($term, $year, $dates) {
            [$classId, $userId] = [$s['of']->enrolment->dance_class_id, $s['of']->enrolment->user_id];
            $price = $s['couple'] === null ? $s['of']->price : $s['of']->forTwo / 2;

            return ['class' => $classId, 'student' => $userId, 'renews' => $s['of']->renews, 'months' => $s['of']->unit === PriceUnit::Lesson
                ? IncomeSpans::perDate($price, $this->withoutPauses($dates[$classId] ?? [], $userId), $year, $s['first'], $s['last'])
                : IncomeSpans::perMonth($term, $s['of']->unit, $price, $year, $s['first'], $s['last'])];
        })->values()->all();
    }

    /**
     * A bundle's price is shared out evenly among the classes it covers.
     *
     * @param  Collection<int, BundleSpan>  $bundles
     * @return list<Charge>
     */
    private function chargesOfBundles(Term $term, int $year, Collection $bundles): array
    {
        return $bundles->flatMap(function (array $b) use ($term, $year) {
            $months = IncomeSpans::perMonth($term, $b['unit'], $b['cost'] / count($b['classes']), $year, $b['first'], $b['last']);

            // One class can be sure (a place already given) and the next only expected.
            return array_map(fn (int $classId, bool $renews) => ['class' => $classId, 'student' => $b['student'], 'renews' => $renews, 'months' => $months],
                array_keys($b['classes']), $b['classes']);
        })->values()->all();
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
