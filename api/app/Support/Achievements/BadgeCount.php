<?php

namespace App\Support\Achievements;

use App\Support\Progress\Runs;
use App\Support\Progress\StudentHistory;
use Carbon\CarbonImmutable;

/** What a student's badges are counted from, to say how far the next step is. */
final readonly class BadgeCount
{
    /**
     * @param  array<string, array<int, CarbonImmutable>>  $earned  By badge: the first, second... time and when.
     */
    public function __construct(
        public StudentHistory $history,
        public Runs $runs,
        public array $earned,
        private CarbonImmutable $today,
    ) {}

    /**
     * How far they are from the next step of a badge in steps: where they
     * are and the number to reach. Null for other badges and when every step
     * is earned.
     *
     * @return array{value: int, target: int}|null
     */
    public function progress(Badge $badge, int ...$have): ?array
    {
        $target = $badge->kind === Badge::STEPS ? $badge->next(...$have) : null;
        if ($target === null) {
            return null;
        }
        $first = $this->history->danced()->first();
        $value = match ($badge->key) {
            // The run they are on now, not their longest.
            'weeks' => $this->runs->current,
            'anniversary' => $first ? (int) CarbonImmutable::parse($first->date)->diffInYears($this->today) : 0,
            default => count($this->earned[$badge->key]),
        };

        return ['value' => min($value, $target), 'target' => $target];
    }
}
