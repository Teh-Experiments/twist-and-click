<?php

namespace App\Support\Achievements;

use App\Models\Setting;

/**
 * The badges every school has: sixteen, in six families a school can switch
 * off one by one. Their names and texts live in the web app's translations,
 * by key.
 */
final class Catalogue
{
    public const SHOWING_UP = 'showing_up';

    public const STEADY = 'steady';

    public const TEAM_PLAYER = 'team_player';

    public const EXPLORING = 'exploring';

    public const GROWING = 'growing';

    public const LOYALTY = 'loyalty';

    public const FAMILIES = [self::SHOWING_UP, self::STEADY, self::TEAM_PLAYER, self::EXPLORING, self::GROWING, self::LOYALTY];

    /** A term needs this many classes of theirs for a "solid term". */
    public const SOLID_TERM_MIN = 8;

    /** The share of a term's classes to dance for a "solid term". */
    public const SOLID_TERM_SHARE = 0.9;

    /** A term or a month needs this many classes of theirs for "reliable" and "full month". */
    public const PERIOD_MIN = 4;

    /** A spot taken this close to the class is a last-minute rescue. */
    public const RESCUE_HOURS = 3;

    /** Different classes to cover spots in for "guest". */
    public const GUEST_CLASSES = 3;

    /** Years since their first class. */
    public const ANNIVERSARIES = [1, 2, 3, 5];

    /** A higher level counts as a step up when the levels below were started at least this long before. */
    public const LEVEL_UP_DAYS = 28;

    /** @return list<Badge> */
    public static function all(): array
    {
        return [
            new Badge('classes', self::SHOWING_UP, Badge::STEPS, [1, 10, 25, 50, 100, 250, 500]),
            new Badge('solid_term', self::SHOWING_UP, Badge::REPEAT),
            new Badge('weeks', self::STEADY, Badge::STEPS, [4, 8, 12, 26, 52]),
            new Badge('full_month', self::STEADY, Badge::REPEAT),
            new Badge('spot_saver', self::TEAM_PLAYER, Badge::STEPS, [1, 5, 15, 30]),
            new Badge('rescue', self::TEAM_PLAYER, Badge::STEPS, [1, 5], surprise: true),
            new Badge('reliable', self::TEAM_PLAYER, Badge::REPEAT),
            new Badge('made_up', self::TEAM_PLAYER, Badge::STEPS, [1, 5]),
            new Badge('new_style', self::EXPLORING, Badge::STEPS, [2, 3]),
            new Badge('both_roles', self::EXPLORING, Badge::ONCE),
            new Badge('double_bill', self::EXPLORING, Badge::ONCE, surprise: true),
            new Badge('guest', self::EXPLORING, Badge::ONCE, surprise: true),
            new Badge('all_set', self::EXPLORING, Badge::ONCE),
            new Badge('level_up', self::GROWING, Badge::REPEAT),
            new Badge('terms', self::LOYALTY, Badge::STEPS, [2, 4, 8, 12]),
            new Badge('anniversary', self::LOYALTY, Badge::STEPS, self::ANNIVERSARIES),
        ];
    }

    /**
     * The badges of the families the school has on; none when achievements are off.
     *
     * @return list<Badge>
     */
    public static function on(?Setting $settings): array
    {
        if ($settings === null || ! $settings->achievements_enabled) {
            return [];
        }
        $off = $settings->achievement_families_off ?? [];

        return array_values(array_filter(self::all(), fn (Badge $b) => ! in_array($b->family, $off, true)));
    }
}
