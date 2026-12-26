<?php

namespace App\Support\System;

/**
 * The folder the app is installed in, below the site's address: "" at the
 * root (classes.myschool.com) or "/classes" in a subfolder
 * (myschool.com/classes). Worked out from the front controller's own address,
 * api/public/index.php, so nothing needs configuring.
 */
class AppFolder
{
    /** "/classes" for /classes/api/public/index.php; "" at the root or when unknown. */
    public static function fromScript(?string $scriptName): string
    {
        $script = str_replace('\\', '/', (string) $scriptName);
        if (! str_ends_with($script, '/api/public/index.php')) {
            return '';
        }

        return rtrim(substr($script, 0, -strlen('/api/public/index.php')), '/');
    }

    /**
     * In a subfolder, requests arrive as /classes/api/...; Laravel's routes
     * start at /api. Takes the folder off the request address, before
     * Laravel reads it.
     *
     * @param  array<string, mixed>  $server  $_SERVER
     */
    public static function strip(array &$server): void
    {
        $folder = self::fromScript($server['SCRIPT_NAME'] ?? null);
        $uri = (string) ($server['REQUEST_URI'] ?? '');
        if ($folder !== '' && str_starts_with($uri, $folder.'/')) {
            $server['REQUEST_URI'] = substr($uri, strlen($folder));
        }
    }
}
