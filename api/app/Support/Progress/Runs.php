<?php

namespace App\Support\Progress;

use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Weeks in a row: how many weeks running a student has danced at least once.
 *
 * Only weeks in which they had something count (a class of theirs, a covered
 * spot or a recovery): weeks with no class for them, such as holidays or the
 * gap between terms, are skipped. A week they danced in adds one. A week
 * missed with notices given in time pauses the run: it neither grows nor
 * ends, for up to three such weeks in a row. A week lost to a late notice or
 * a no-show ends it. The week in progress can only add to the run.
 */
final readonly class Runs
{
    /** Weeks missed with notice in time that a run survives in a row. */
    public const MAX_PAUSED = 3;

    /**
     * @param  array<int, CarbonImmutable>  $reached  When a run first got to each length.
     */
    private function __construct(
        public int $current,
        public int $longest,
        /** The latest week was missed with notice: the run is waiting. */
        public bool $paused,
        public array $reached,
    ) {}

    /** @param  Collection<int, HistoryEntry>  $entries */
    public static function of(Collection $entries, CarbonImmutable $today): self
    {
        $thisWeek = $today->startOfWeek(CarbonImmutable::MONDAY)->toDateString();
        $run = $longest = $paused = 0;
        $reached = [];
        foreach ($entries->groupBy(fn (HistoryEntry $e) => $e->week())->sortKeys() as $week => $items) {
            $danced = $items->first(fn (HistoryEntry $e) => $e->danced());
            if ($danced) {
                $run++;
                $paused = 0;
                $reached[$run] ??= $danced->at;
                $longest = max($longest, $run);
            } elseif ($week === $thisWeek) {
                continue;
            } elseif ($items->every(fn (HistoryEntry $e) => $e->outcome === HistoryEntry::NOTICE) && $paused < self::MAX_PAUSED) {
                $paused++;
            } else {
                $run = $paused = 0;
            }
        }

        return new self($run, $longest, $run > 0 && $paused > 0, $reached);
    }

    /** @return array{current: int, longest: int, paused: bool} */
    public function toArray(): array
    {
        return ['current' => $this->current, 'longest' => $this->longest, 'paused' => $this->paused];
    }
}
