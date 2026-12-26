<?php

namespace App\Support\Push;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * The services that take notifications to each browser: Google's, Mozilla's,
 * Apple's and Microsoft's. The address of a device comes from the browser, so
 * the server only ever writes to these: any other could be a machine inside
 * the hosting's own network.
 */
class PushServices
{
    /** Each with everything below it. */
    private const HOSTS = ['fcm.googleapis.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];

    /** One of each of the two that phones use, to see whether the hosting lets the app reach them. */
    private const REACH = ['Google' => 'https://fcm.googleapis.com/', 'Apple' => 'https://web.push.apple.com/'];

    public static function knows(string $address): bool
    {
        $parts = parse_url($address);
        if ($parts === false || ($parts['scheme'] ?? '') !== 'https' || isset($parts['user']) || isset($parts['pass']) || ($parts['port'] ?? 443) !== 443) {
            return false;
        }
        $host = mb_strtolower($parts['host'] ?? '');

        return array_any(self::HOSTS, fn (string $known) => $host === $known || str_ends_with($host, '.'.$known));
    }

    /** @return list<string> the ones this server cannot reach; any answer at all is enough */
    public function unreachable(): array
    {
        return array_keys(array_filter(self::REACH, function (string $address) {
            try {
                Http::timeout(4)->withoutRedirecting()->get($address);

                return false;
            } catch (Throwable $e) {
                Log::info('Push service out of reach: '.$e->getMessage());

                return true;
            }
        }));
    }
}
