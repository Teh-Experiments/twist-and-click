<?php

namespace App\Support\System;

/**
 * Work that can take longer than the half minute most hosting gives a page:
 * a copy of the database, putting one back, an update, the example school.
 * Cut half way, it leaves half a copy, or an update that says "already
 * running" for ten minutes. So PHP's limit is raised for this request, where
 * the hosting lets the app do it; where it does not, nothing changes.
 */
class LongWork
{
    /** Enough for a big school on slow hosting. */
    public const SECONDS = 300;

    /** Gives this request at least that long, counted from now. */
    public static function allow(int $seconds = self::SECONDS): void
    {
        $limit = (int) ini_get('max_execution_time');
        // No limit (the scheduled task, a command) is already enough.
        if ($limit > 0 && $limit < $seconds && function_exists('set_time_limit')) {
            @set_time_limit($seconds);
        }
    }
}
