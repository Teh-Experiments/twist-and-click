<?php

namespace App\Support\Schedule;

use App\Models\ClassScheduleChange;
use App\Models\DanceClass;

/**
 * Whether two weekly classes are ever on at the same time, counting a class
 * that starts later and one whose day or time changes from a date to come.
 *
 * @phpstan-type Period array{weekday: int, start: int, end: int, starts_at: string, room_id: int, from: string, until: string}
 */
class ClassTimes
{
    private const ALWAYS = ['0000-01-01', '9999-12-31'];

    /**
     * When the other class is on during this one, or null. Only between the
     * two dates, if given, and only in the same room when asked.
     */
    public static function clash(DanceClass $class, DanceClass $other, bool $sameRoom, ?string $from = null, ?string $to = null): ?string
    {
        foreach (self::periods($class) as $a) {
            foreach (self::periods($other) as $b) {
                if ($a['weekday'] === $b['weekday'] && $a['start'] < $b['end'] && $b['start'] < $a['end']
                    && (! $sameRoom || $a['room_id'] === $b['room_id'])
                    && max($a['from'], $b['from'], $from ?? self::ALWAYS[0]) <= min($a['until'], $b['until'], $to ?? self::ALWAYS[1])) {
                    return $b['starts_at'];
                }
            }
        }

        return null;
    }

    /**
     * The class's weekly times, each with its first and last day.
     *
     * @return list<Period>
     */
    private static function periods(DanceClass $class): array
    {
        $change = $class->scheduleChange;
        $periods = [self::period($class, $class->starts_on?->toDateString(), $change?->from_date->subDay()->toDateString())];
        if ($change) {
            $periods[] = self::period($change, $change->from_date->toDateString(), null);
        }

        return $periods;
    }

    /** @return Period */
    private static function period(DanceClass|ClassScheduleChange $times, ?string $from, ?string $until): array
    {
        [$h, $m] = array_map('intval', explode(':', $times->starts_at));
        $start = $h * 60 + $m;

        return [
            'weekday' => $times->weekday, 'start' => $start, 'end' => $start + $times->duration_minutes,
            'starts_at' => $times->starts_at, 'room_id' => (int) $times->room_id,
            'from' => $from ?? self::ALWAYS[0], 'until' => $until ?? self::ALWAYS[1],
        ];
    }
}
