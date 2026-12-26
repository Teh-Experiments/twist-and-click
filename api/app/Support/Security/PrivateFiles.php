<?php

namespace App\Support\Security;

use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Checks, the way a stranger would, that the files under api/ cannot be
 * downloaded: the configuration (api/.env, with the database password and
 * the encryption key) and, standing in for the rest (database file, logs,
 * copies), api/composer.json, which every install has. Both are closed by
 * api/.htaccess; a hosting that ignores .htaccess files leaves them open.
 */
class PrivateFiles
{
    public const OK = 'ok';

    public const FAIL = 'fail';

    /** The address could not be reached, or did not answer as this app. */
    public const UNKNOWN = 'unknown';

    /** "ok", "fail" or "unknown" for the app at $baseUrl (with its folder, no trailing slash). */
    public function check(string $baseUrl): string
    {
        $base = rtrim($baseUrl, '/');

        $env = $this->get($base.'/api/.env');
        $composer = $this->get($base.'/api/composer.json');
        if (str_contains((string) $env, 'APP_KEY=') || str_contains((string) $composer, '"twist-and-click/api"')) {
            return self::FAIL;
        }

        // Only "ok" when the address really is this app: a wrong APP_URL would
        // ask another site, whose 404 proves nothing.
        return str_contains((string) $this->get($base.'/'), '<app-root') ? self::OK : self::UNKNOWN;
    }

    /** The body of a successful answer, or null. */
    private function get(string $url): ?string
    {
        try {
            // Its own address: a self-signed certificate must not hide an open file.
            $res = Http::timeout(3)->withoutVerifying()->withoutRedirecting()->get($url);
        } catch (Throwable) {
            return null;
        }

        return $res->successful() ? $res->body() : null;
    }
}
