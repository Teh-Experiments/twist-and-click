<?php

namespace App\Support\System;

/**
 * Tells whether the install wizard has completed.
 *
 * Kept free of database calls so it can run before the database exists.
 */
class Installation
{
    public static function isInstalled(): bool
    {
        if (config('dance.assume_installed')) {
            return true;
        }

        return is_file(config('dance.installed_marker'));
    }

    public static function markInstalled(): void
    {
        $marker = config('dance.installed_marker');
        @mkdir(dirname($marker), 0775, true);
        file_put_contents($marker, json_encode(['installed_at' => now()->toIso8601String()]));
        @unlink(self::startedMarker());
    }

    /** The wizard starts to write in this database (see Installer::databaseId). */
    public static function markStarted(string $database): void
    {
        @mkdir(dirname(self::startedMarker()), 0775, true);
        file_put_contents(self::startedMarker(), $database);
    }

    /** Whether an attempt of the wizard on this database stopped half way. */
    public static function startedOn(string $database): bool
    {
        return is_file(self::startedMarker()) && file_get_contents(self::startedMarker()) === $database;
    }

    private static function startedMarker(): string
    {
        return dirname(config('dance.installed_marker')).'/installing.txt';
    }
}
