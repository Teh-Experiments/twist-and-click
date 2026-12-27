<?php

namespace App\Support\Stats;

use App\Models\Term;
use App\Models\User;
use App\Support\Engagement\DriftingStudents;
use App\Support\Progress\HistoryEntry;
use App\Support\Progress\StudentHistory;
use Carbon\CarbonImmutable;

/**
 * The students who bring in the most, in a year or in a whole term (also its
 * days in another year), so a school can look after them. It is what they
 * should pay, counted like Income, with their attendance in the same time and
 * whether they may be drifting away today. Only for managers: nothing about it
 * is ever shown to students. Someone whose data was deleted is not in it.
 *
 * @phpstan-import-type Charge from TermCharges
 */
class TopStudents
{
    public const SHOWN = 10;

    public function __construct(
        private readonly TermCharges $charges,
        private readonly DriftingStudents $drifting,
    ) {}

    /** @return array{data: list<array<string, mixed>>, tied: int} */
    public function ofYear(int $year): array
    {
        $from = CarbonImmutable::create($year, 1, 1);
        $to = CarbonImmutable::create($year, 12, 31);
        $terms = Term::query()->with('classPrices')
            ->where('starts_on', '<=', $to->toDateString())->where('ends_on', '>=', $from->toDateString())->get();

        return $this->top($terms->flatMap(fn (Term $t) => $this->of($t, [$year]))->all(), $from, $to);
    }

    /** @return array{data: list<array<string, mixed>>, tied: int} */
    public function ofTerm(Term $term): array
    {
        return $this->top($this->of($term, range($term->starts_on->year, $term->ends_on->year)), $term->starts_on, $term->ends_on);
    }

    /**
     * A term's charges in some years, each knowing its term.
     *
     * @param  list<int>  $years
     * @return list<array{term: int, charge: Charge}>
     */
    private function of(Term $term, array $years): array
    {
        $out = [];
        foreach ($years as $year) {
            foreach ($this->charges->of($term, $year)['charges'] as $charge) {
                $out[] = ['term' => $term->id, 'charge' => $charge];
            }
        }

        return $out;
    }

    /**
     * @param  array<int, array{term: int, charge: Charge}>  $lines
     * @return array{data: list<array<string, mixed>>, tied: int}
     */
    private function top(array $lines, CarbonImmutable $from, CarbonImmutable $to): array
    {
        $sums = [];
        foreach ($lines as ['term' => $termId, 'charge' => $charge]) {
            $sum = $sums[$charge['student']] ?? ['enrolled' => 0.0, 'projected' => 0.0, 'enrolments' => []];
            $sum[$charge['renews'] ? 'projected' : 'enrolled'] += array_sum($charge['months']);
            if (! $charge['renews'] && $charge['months'] !== []) {
                $sum['enrolments'][$termId.'-'.$charge['class']] = true;
            }
            $sums[$charge['student']] = $sum;
        }

        $students = User::query()->whereIn('id', array_keys($sums))->whereNull('erased_at')->get();
        $ranked = $students->toBase()->map(fn (User $u) => [
            'student' => $u,
            'enrolled' => round($sums[$u->id]['enrolled'], 2),
            'projected' => round($sums[$u->id]['projected'], 2),
            'total' => round($sums[$u->id]['enrolled'] + $sums[$u->id]['projected'], 2),
            'enrolments' => count($sums[$u->id]['enrolments']),
        ])->filter(fn (array $r) => $r['total'] > 0)
            ->sort(fn (array $a, array $b) => [$b['total'], $a['student']->name] <=> [$a['total'], $b['student']->name])->values();
        $shown = $ranked->take(self::SHOWN);
        $drifting = array_column($this->drifting->list()['data'], 'reasons', 'id');

        return [
            'data' => $shown->map(fn (array $r) => [
                'user_id' => $r['student']->id,
                'name' => $r['student']->name,
                'active' => (bool) $r['student']->active,
                'enrolled' => $r['enrolled'],
                'projected' => $r['projected'],
                'enrolments' => $r['enrolments'],
                'attendance' => $this->attendance($r['student'], $from, $to),
                // The strongest sign that they may be about to leave.
                'drifting' => $drifting[$r['student']->id][0] ?? null,
            ])->values()->all(),
            // How many more bring in as much as the last one shown.
            'tied' => $ranked->skip(self::SHOWN)->where('total', $shown->last()['total'] ?? null)->count(),
        ];
    }

    /** Of their own classes held from one day to another, the part they came to; null without any. */
    private function attendance(User $student, CarbonImmutable $from, CarbonImmutable $to): ?float
    {
        $held = StudentHistory::of($student)->classes()
            ->filter(fn (HistoryEntry $e) => $e->date >= $from->toDateString() && $e->date <= $to->toDateString());

        return $held->isEmpty() ? null : round($held->filter(fn (HistoryEntry $e) => $e->danced())->count() / $held->count(), 4);
    }
}
