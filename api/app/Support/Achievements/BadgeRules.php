<?php

namespace App\Support\Achievements;

use App\Support\Progress\HistoryEntry;
use App\Support\Progress\Runs;
use App\Support\Progress\StudentHistory;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * When a student earned each badge that counts things one after another:
 * classes, weeks in a row, spots, styles, roles, levels, terms and years.
 * Every answer has the same shape: the first, second, third... time it
 * happened, and when.
 */
final class BadgeRules
{
    public const ANNIVERSARIES = [1, 2, 3, 5];

    /** @return array<string, array<int, CarbonImmutable>> */
    public static function of(StudentHistory $history, Runs $runs): array
    {
        $danced = $history->danced();
        $spots = $history->spots();
        $own = $history->classes()->filter(fn (HistoryEntry $e) => $e->danced())->values();
        $inClass = $danced->filter(fn (HistoryEntry $e) => $e->session !== null)->values();
        $guest = self::firsts($spots, fn (HistoryEntry $e) => $e->session->dance_class_id)->get(Catalogue::GUEST_CLASSES - 1);

        return [
            'classes' => self::nth($danced),
            'weeks' => $runs->reached,
            'spot_saver' => self::nth($spots),
            'rescue' => self::nth($spots->filter(fn (HistoryEntry $e) => $e->claim->claimed_at->greaterThanOrEqualTo($e->session->starts_at->subHours(Catalogue::RESCUE_HOURS)))->values()),
            'made_up' => self::nth($danced->filter(fn (HistoryEntry $e) => $e->kind === HistoryEntry::KIND_RECOVERY)->values()),
            'new_style' => self::nth(self::firsts($inClass, fn (HistoryEntry $e) => $e->danceClass()->discipline_id)),
            'both_roles' => self::bothRoles($inClass),
            'double_bill' => self::doubleBill($inClass),
            'guest' => $guest ? [1 => $guest->at] : [],
            'level_up' => self::levelUps($own),
            'terms' => self::nth(self::firsts($own, fn (HistoryEntry $e) => $e->session->term_id)),
            'anniversary' => self::anniversaries($danced),
        ];
    }

    /**
     * @param  Collection<int, HistoryEntry>  $items
     * @return array<int, CarbonImmutable>
     */
    public static function nth(Collection $items): array
    {
        return $items->values()->mapWithKeys(fn (HistoryEntry $e, int $i) => [$i + 1 => $e->at])->all();
    }

    /**
     * The first entry of each different thing (style, class, term), in order.
     *
     * @param  Collection<int, HistoryEntry>  $items
     * @param  callable(HistoryEntry): int  $of
     * @return Collection<int, HistoryEntry>
     */
    private static function firsts(Collection $items, callable $of): Collection
    {
        return $items->unique($of)->values();
    }

    /**
     * Danced as leader and as follower, in any classes.
     *
     * @param  Collection<int, HistoryEntry>  $inClass
     * @return array<int, CarbonImmutable>
     */
    private static function bothRoles(Collection $inClass): array
    {
        $seen = [];
        foreach ($inClass as $e) {
            $role = $e->role();
            if ($role === null) {
                continue;
            }
            $seen[$role] = true;
            if (isset($seen['both']) || isset($seen['leader'], $seen['follower'])) {
                return [1 => $e->at];
            }
        }

        return [];
    }

    /**
     * Two classes danced on the same day.
     *
     * @param  Collection<int, HistoryEntry>  $inClass
     * @return array<int, CarbonImmutable>
     */
    private static function doubleBill(Collection $inClass): array
    {
        $days = [];
        foreach ($inClass as $e) {
            $days[$e->date] = ($days[$e->date] ?? 0) + 1;
            if ($days[$e->date] === 2) {
                return [1 => $e->at];
            }
        }

        return [];
    }

    /**
     * Each time they started a level above every level of that style they
     * had started a while before. Two levels started together are no step up.
     *
     * @param  Collection<int, HistoryEntry>  $own
     * @return array<int, CarbonImmutable>
     */
    private static function levelUps(Collection $own): array
    {
        $started = [];
        $ups = collect();
        foreach ($own as $e) {
            $class = $e->danceClass();
            $known = $started[$class->discipline_id] ?? [];
            if (isset($known[$class->level_id])) {
                continue;
            }
            $before = CarbonImmutable::parse($e->date)->subDays(Catalogue::LEVEL_UP_DAYS)->toDateString();
            $below = collect($known)->filter(fn (array $l) => $l['since'] <= $before);
            if ($below->isNotEmpty() && $class->level->position > $below->max('position')) {
                $ups->push($e);
            }
            $started[$class->discipline_id][$class->level_id] = ['position' => $class->level->position, 'since' => $e->date];
        }

        return self::nth($ups);
    }

    /**
     * Still dancing one, two, three and five years after the first class:
     * the first time they danced on or after each anniversary.
     *
     * @param  Collection<int, HistoryEntry>  $danced
     * @return array<int, CarbonImmutable>
     */
    private static function anniversaries(Collection $danced): array
    {
        $first = $danced->first();
        $earned = [];
        foreach ($first ? self::ANNIVERSARIES : [] as $years) {
            $day = CarbonImmutable::parse($first->date)->addYears($years)->toDateString();
            $back = $danced->first(fn (HistoryEntry $e) => $e->date >= $day);
            if ($back) {
                $earned[$years] = $back->at;
            }
        }

        return $earned;
    }
}
