<?php

namespace App\Support\Progress;

use Illuminate\Support\Collection;

/**
 * The long view of a student's history: their personal bests.
 */
final readonly class ProgressJourney
{
    /** A term needs this many classes of theirs to be anyone's "best term". */
    public const BEST_TERM_MIN = 4;

    public function __construct(private StudentHistory $history) {}

    /**
     * Their busiest week, best term, first day and totals.
     *
     * @return array<string, mixed>
     */
    public function bests(): array
    {
        $danced = $this->history->danced();
        $week = $danced->countBy(fn (HistoryEntry $e) => $e->week())->sortKeys()->sortDesc();
        $term = $this->history->classes()->groupBy(fn (HistoryEntry $e) => $e->session->term_id)
            ->filter(fn (Collection $items) => $items->count() >= self::BEST_TERM_MIN)
            ->map(fn (Collection $items) => [
                'name' => $items->first()->enrolment->term->name,
                'held' => $items->count(),
                'attendance' => round($items->filter(fn (HistoryEntry $e) => $e->danced())->count() / $items->count(), 4),
                'starts' => $items->first()->enrolment->term->starts_on->toDateString(),
            ])
            // The best attendance; between equals, the latest term.
            ->sortBy([['attendance', 'desc'], ['starts', 'desc']])->first();

        return [
            'since' => $danced->first()?->date,
            'danced' => $danced->count(),
            'minutes' => $danced->sum(fn (HistoryEntry $e) => $e->minutes()),
            'busiest_week' => $week->isEmpty() ? null : ['week' => $week->keys()->first(), 'danced' => $week->first()],
            'best_term' => $term ? collect($term)->except('starts')->all() : null,
        ];
    }
}
