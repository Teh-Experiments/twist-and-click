<?php

namespace App\Support\Progress;

use App\Models\Discipline;
use App\Models\Level;

/** One role of one of a student's enrolments: in which level, from when to when. */
final readonly class LevelLine
{
    public function __construct(
        /** leader or follower; null in a style danced alone. */
        public ?string $role,
        public Discipline $discipline,
        public Level $level,
        /** Y-m-d. */
        public string $since,
        /** Y-m-d, today at the latest. */
        public string $until,
        /** They are in that class today. */
        public bool $current,
    ) {}
}
