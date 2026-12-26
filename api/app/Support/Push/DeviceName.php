<?php

namespace App\Support\Push;

/** A name for a device in the person's list, such as "Chrome · Android", from what its browser says of itself. */
class DeviceName
{
    /** In this order: most browsers also call themselves Chrome or Safari. */
    private const BROWSERS = [
        'Samsung Internet' => '/SamsungBrowser/', 'Edge' => '/Edg(A|iOS)?\//', 'Opera' => '/OPR\//',
        'Firefox' => '/Firefox|FxiOS/', 'Chrome' => '/Chrome|CriOS/', 'Safari' => '/Safari|AppleWebKit/',
    ];

    private const SYSTEMS = [
        'iPhone' => '/iPhone/', 'iPad' => '/iPad/', 'Android' => '/Android/', 'Windows' => '/Windows/',
        'ChromeOS' => '/CrOS/', 'Mac' => '/Macintosh/', 'Linux' => '/Linux/',
    ];

    public static function from(?string $agent): string
    {
        $system = self::first(self::SYSTEMS, (string) $agent);
        // There they only arrive in the app on the home screen, which is no browser to its owner.
        if ($system === 'iPhone' || $system === 'iPad') {
            return $system;
        }

        return implode(' · ', array_filter([self::first(self::BROWSERS, (string) $agent), $system])) ?: '?';
    }

    /** @param  array<string, string>  $names */
    private static function first(array $names, string $agent): ?string
    {
        return array_find_key($names, fn (string $pattern) => preg_match($pattern, $agent) === 1);
    }
}
