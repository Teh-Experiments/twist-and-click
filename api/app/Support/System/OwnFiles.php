<?php

namespace App\Support\System;

use Illuminate\Support\Facades\DB;

/**
 * The files with the school's secrets and data that this app writes itself:
 * api/.env (database password, encryption key), the copies of the database,
 * the logs and, with SQLite, the database. The web server already refuses
 * them (api/.htaccess). On a shared hosting that keeps its customers apart
 * badly, another account's script could still read them from the disk, so
 * they are closed to everyone but their owner.
 */
class OwnFiles
{
    /** @return list<string> every such file and folder that exists */
    public function paths(): array
    {
        $backups = (string) config('dance.backup_path');
        $connection = DB::connection();
        $database = $connection->getDriverName() === 'sqlite' ? (string) $connection->getDatabaseName() : '';

        return array_values(array_filter([
            app()->environmentFilePath(),
            ...(glob(storage_path('logs').'/*.log') ?: []),
            $backups,
            ...(glob($backups.'/backup-*') ?: []),
            $database,
        ], fn (string $path) => $path !== '' && file_exists($path)));
    }

    public function closeAll(): void
    {
        array_map(fn (string $path) => self::close($path), $this->paths());
    }

    /**
     * Only the owner reads $path from now on. Left as it is where PHP runs as
     * a user the whole hosting shares, not as the school's account: closing
     * it there would keep out nobody but the school's own scheduled task.
     */
    public static function close(string $path): void
    {
        if (PHP_OS_FAMILY !== 'Windows' && self::open($path) && @fileowner($path) === @fileowner(base_path('artisan'))) {
            @chmod($path, is_dir($path) ? 0700 : 0600);
        }
        // PHP remembers what it last read about a file: its size too, which is about to change.
        clearstatcache(true, $path);
    }

    /**
     * PHP runs as the account the app's files belong to, so it can close them
     * and a school can too. Otherwise it is a user every site of the server
     * shares, which must be able to read them: closing them would stop the app.
     */
    public function ours(): bool
    {
        $owner = @fileowner(base_path('artisan'));
        if (function_exists('posix_geteuid')) {
            return posix_geteuid() === $owner;
        }
        // Without the posix extension: whose is a file PHP has just made?
        $probe = @tempnam(storage_path('app'), 'own');
        $mine = $probe === false ? null : @fileowner($probe);
        if ($probe !== false) {
            @unlink($probe);
        }

        return $mine === $owner;
    }

    /** @return list<string> the ones other accounts can read, as the hosting's file manager names them */
    public function openToOthers(): array
    {
        $open = array_filter($this->paths(), fn (string $path) => self::open($path));

        // Inside the app's folder they are named from it; copies kept elsewhere (DANCE_BACKUP_PATH), in full.
        $name = fn (string $path) => str_starts_with($path, base_path())
            ? 'api/'.ltrim(str_replace('\\', '/', substr($path, strlen(base_path()))), '/')
            : $path;

        return array_values(array_map($name, $open));
    }

    private static function open(string $path): bool
    {
        clearstatcache(true, $path);
        // The last digit of a file's mode: what everybody else may do. Windows has no such thing.
        $open = PHP_OS_FAMILY !== 'Windows' && ((int) @fileperms($path) & 0007) !== 0;
        clearstatcache(true, $path);

        return $open;
    }
}
