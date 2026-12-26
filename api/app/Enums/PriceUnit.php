<?php

namespace App\Enums;

use Carbon\CarbonImmutable;

/**
 * What a term's prices are for, so each school can charge its own way. The
 * price is always for one weekly class a student is enrolled in.
 */
enum PriceUnit: string
{
    /** The whole term, whatever its length. */
    case Term = 'term';
    /** Each calendar quarter. */
    case Quarter = 'quarter';
    /** Each calendar month. */
    case Month = 'month';
    /** Each week. */
    case Week = 'week';
    /** Each class date held (holidays and cancelled dates are not charged). */
    case Lesson = 'class';

    /**
     * What $days days in one calendar month owe at $price, for the units
     * counted by time. Part of a month or quarter owes its share by days.
     */
    public function forDays(float $price, CarbonImmutable $day, int $days, int $termDays): float
    {
        return match ($this) {
            self::Term => $price * $days / $termDays,
            self::Quarter => $price * $days / ((int) $day->firstOfQuarter()->diffInDays($day->lastOfQuarter()) + 1),
            self::Month => $price * $days / $day->daysInMonth,
            self::Week => $price * $days / 7,
            self::Lesson => 0.0,
        };
    }
}
