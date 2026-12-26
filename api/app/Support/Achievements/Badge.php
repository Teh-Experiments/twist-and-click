<?php

namespace App\Support\Achievements;

/** One badge of the catalogue: what family it belongs to and how it is earned over time. */
final readonly class Badge
{
    /** Earned in steps, each a number to reach (10 classes, 25 classes...). */
    public const STEPS = 'steps';

    /** Earned again every time it happens (each term, each month). */
    public const REPEAT = 'repeat';

    /** Earned once. */
    public const ONCE = 'once';

    /**
     * @param  'showing_up'|'steady'|'team_player'|'exploring'|'growing'|'loyalty'  $family
     * @param  'steps'|'repeat'|'once'  $kind
     * @param  list<int>  $steps  The numbers to reach, for a badge in steps.
     */
    public function __construct(
        public string $key,
        public string $family,
        public string $kind,
        public array $steps = [],
        /** Not shown until earned. */
        public bool $surprise = false,
    ) {}

    /** The next number to reach after the steps already earned, or null when all are. */
    public function next(int ...$earned): ?int
    {
        foreach ($this->steps as $step) {
            if (! in_array($step, $earned, true)) {
                return $step;
            }
        }

        return null;
    }
}
