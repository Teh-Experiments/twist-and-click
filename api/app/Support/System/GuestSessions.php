<?php

namespace App\Support\System;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Every visit without a cookie starts a session, a row that stays for hours.
 * Somebody opening the login page thousands of times could fill a small
 * database, so only the newest sessions of people who are not logged in are
 * kept. A real visitor who loses theirs just gets a new one.
 */
class GuestSessions
{
    /** Far more than the people who have the login page open at once. */
    public const KEEP = 2000;

    /** At most once a minute. */
    public function trimIfDue(): void
    {
        if (Cache::add('sessions:trimmed', true, 60)) {
            $this->trim();
        }
    }

    /** Returns how many were removed. */
    public function trim(): int
    {
        if (config('session.driver') !== 'database') {
            return 0;
        }
        $guests = fn () => DB::table((string) config('session.table', 'sessions'))->whereNull('user_id');
        // The last activity of the first one past the limit: that one and the older ones go.
        $oldest = $guests()->orderByDesc('last_activity')->offset(self::KEEP)->limit(1)->value('last_activity');

        return $oldest === null ? 0 : $guests()->where('last_activity', '<=', $oldest)->delete();
    }
}
