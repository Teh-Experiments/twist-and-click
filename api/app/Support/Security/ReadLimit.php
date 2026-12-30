<?php

namespace App\Support\Security;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;

/**
 * How much one signed-in person may read in a minute: pages, pictures and
 * parts of videos. It stops a script that copies the school's data, or keeps
 * the hosting busy, with somebody's account, and leaves a line in the activity
 * log for the managers.
 *
 * Nobody using the app comes near it: the largest page (a student's Home) asks
 * for 16 things, and the largest recap video is 100 parts.
 */
class ReadLimit
{
    public const PER_MINUTE = 600;

    public static function for(Request $request): Limit
    {
        if (! $request->isMethodSafe()) {
            return Limit::none();
        }

        $by = 'reads|'.$request->user()?->getAuthIdentifier();
        // A minute that is over leaves nothing behind. When a page's requests
        // start a minute together, the file cache can lose when its count ends,
        // which would then go on adding up for days.
        $count = md5('reads'.$by); // as ThrottleRequests calls it
        if (! Cache::has($count.':timer')) {
            RateLimiter::resetAttempts($count);
        }

        return Limit::perMinute(self::PER_MINUTE)
            ->by($by)
            ->response(function (Request $request, array $headers) {
                self::note($request);
                throw new ThrottleRequestsException('Too Many Attempts.', headers: $headers);
            });
    }

    /** Once an hour for each person: a script goes on asking, and its lines would hide the others. */
    private static function note(Request $request): void
    {
        $user = $request->user();
        if (Cache::add('reads-noted|'.$user?->getAuthIdentifier(), true, 3600)) {
            Audit::record('too_many_reads', $user);
        }
    }
}
