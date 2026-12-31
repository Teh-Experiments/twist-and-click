<?php

namespace App\Support\System;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;

/**
 * Whether the hosting runs the app's scheduled task (cron). Without one, the
 * same work is done while people use the app (RunDueTasks).
 */
class ScheduledTask
{
    /** An old name, kept so that installs don't forget when it last ran. */
    private const SEEN = 'spot-alerts:cron-seen';

    /** It is running now. */
    public static function mark(): void
    {
        Cache::forever(self::SEEN, CarbonImmutable::now()->getTimestamp());
    }

    /** When it last ran; null when it never has. */
    public static function lastSeen(): ?CarbonImmutable
    {
        $at = Cache::get(self::SEEN);

        return $at === null ? null : CarbonImmutable::createFromTimestamp($at);
    }

    /** It ran in the last quarter of an hour. */
    public static function runs(): bool
    {
        return self::lastSeen()?->isAfter(CarbonImmutable::now()->subMinutes(15)) ?? false;
    }
}
