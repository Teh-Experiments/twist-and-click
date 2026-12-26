<?php

namespace App\Support\Achievements;

use App\Support\Progress\HistoryEntry;
use App\Support\Progress\StudentHistory;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * The badges earned by a whole term or a whole month that went well: solid
 * term, reliable and full month. Only terms and months that are over count.
 *
 * A notice given in time never costs a badge by itself: a class missed with
 * notice and made up in the same term or month (a covered spot or a used
 * recovery) counts as danced.
 */
final class PeriodRules
{
    /** @return array<string, array<int, CarbonImmutable>> */
    public static function of(StudentHistory $history, CarbonImmutable $today): array
    {
        $extras = $history->danced()->reject(fn (HistoryEntry $e) => $e->isClass());
        [$solid, $reliable, $months] = [collect(), collect(), collect()];

        $terms = $history->classes()->groupBy(fn (HistoryEntry $e) => $e->session->term_id)
            ->sortBy(fn (Collection $items) => $items->first()->enrolment->term->starts_on->toDateString());
        foreach ($terms as $items) {
            $term = $items->first()->enrolment->term;
            if ($term->ends_on->toDateString() >= $today->toDateString()) {
                continue;
            }
            $madeUp = $extras->filter(fn (HistoryEntry $e) => $e->date >= $term->starts_on->toDateString() && $e->date <= $term->ends_on->toDateString())->count();
            $count = self::count($items, $madeUp);
            if ($count['held'] >= Catalogue::SOLID_TERM_MIN && $count['danced'] / $count['held'] >= Catalogue::SOLID_TERM_SHARE) {
                $solid->push($items->last());
            }
            if ($count['held'] >= Catalogue::PERIOD_MIN && $count['unannounced'] === 0) {
                $reliable->push($items->last());
            }
        }

        foreach ($history->classes()->groupBy(fn (HistoryEntry $e) => $e->month())->sortKeys() as $month => $items) {
            if ($month >= $today->format('Y-m')) {
                continue;
            }
            $count = self::count($items, $extras->filter(fn (HistoryEntry $e) => $e->month() === $month)->count());
            if ($count['held'] >= Catalogue::PERIOD_MIN && $count['danced'] === $count['held']) {
                $months->push($items->last());
            }
        }

        return [
            'solid_term' => BadgeRules::nth($solid),
            'reliable' => BadgeRules::nth($reliable),
            'full_month' => BadgeRules::nth($months),
        ];
    }

    /**
     * Their classes of a term or month: how many were held, how many count
     * as danced (with the notices in time they made up) and how many they
     * missed with a late notice or none.
     *
     * @param  Collection<int, HistoryEntry>  $items
     * @return array{held: int, danced: int, unannounced: int}
     */
    private static function count(Collection $items, int $madeUp): array
    {
        $danced = $items->filter(fn (HistoryEntry $e) => $e->danced())->count();
        $notices = $items->filter(fn (HistoryEntry $e) => $e->outcome === HistoryEntry::NOTICE)->count();

        return [
            'held' => $items->count(),
            'danced' => $danced + min($madeUp, $notices),
            'unannounced' => $items->count() - $danced - $notices,
        ];
    }
}
