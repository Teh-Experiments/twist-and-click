<?php

namespace App\Models\Concerns;

/**
 * Held every week at an hour ("19:30") for some minutes: a class, or a change of one to come.
 *
 * @property string $starts_at
 * @property int $duration_minutes
 */
trait HasTimes
{
    /** Start time as minutes after midnight. */
    public function startMinute(): int
    {
        return self::minutes($this->starts_at);
    }

    public function endMinute(): int
    {
        return $this->startMinute() + $this->duration_minutes;
    }

    /** "19:30" as minutes after midnight. */
    public static function minutes(string $time): int
    {
        [$h, $m] = array_map('intval', explode(':', $time));

        return $h * 60 + $m;
    }
}
