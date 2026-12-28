<?php

namespace App\Support\Stats;

use App\Enums\SessionStatus;
use App\Models\SessionVisitor;
use App\Models\Term;
use Illuminate\Database\Eloquent\Builder;

/**
 * What the people who came, or will come, to a single class date of a term
 * pay: the price written for each, else their class's price for a single
 * class. They pay on the date itself, and nothing when it is cancelled.
 */
class IncomeVisitors
{
    /**
     * The charges per class and month, and the term's own figures: how many
     * visitors, what they bring, and those nobody has set a price for (left
     * out), with the first date that has one.
     *
     * @return array{
     *   charges: list<array{class: int, month: int, amount: float}>,
     *   visitors: array{count: int, income: float, unpriced: int, unpriced_session_id: int|null}
     * }
     */
    public static function of(Term $term, int $year): array
    {
        $visitors = SessionVisitor::query()->with('session')
            ->whereHas('session', fn (Builder $session) => $session->where('term_id', $term->id)
                ->where('status', SessionStatus::Scheduled->value)
                ->whereBetween('date', ["$year-01-01", "$year-12-31"]))
            ->get()->sortBy(fn (SessionVisitor $v) => [$v->session->starts_at, $v->id]);
        $charges = [];
        $unpriced = [];
        foreach ($visitors as $visitor) {
            $session = $visitor->session;
            $price = $visitor->price ?? $term->visitPriceOf($session->dance_class_id);
            if ($price === null) {
                $unpriced[] = $session->id;

                continue;
            }
            $charges[] = ['class' => $session->dance_class_id, 'month' => $session->date->month, 'amount' => $price];
        }

        return ['charges' => $charges, 'visitors' => [
            'count' => $visitors->count(),
            'income' => round(array_sum(array_column($charges, 'amount')), 2),
            'unpriced' => count($unpriced),
            'unpriced_session_id' => $unpriced[0] ?? null,
        ]];
    }
}
