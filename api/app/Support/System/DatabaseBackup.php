<?php

namespace App\Support\System;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

/**
 * Copies of the database written by PHP itself, so a school needs no command
 * line or phpMyAdmin: one is saved before every update and a manager can
 * make one, download it or put its data back. A copy is a gzip file with
 * one JSON line per row, kept in api/storage/app/private/backups (the
 * folder cannot be downloaded from the web; see config dance.backup_path).
 * DatabaseRestore puts one back.
 */
class DatabaseBackup
{
    /** At the end of a copy's name while it is being written. */
    private const UNFINISHED = '.part';

    /** Copies kept; older ones are deleted. */
    public const KEEP = 5;

    /** The reason of the copy the app saves by itself every day (DailyUpkeep). */
    public const DAILY = 'daily';

    /** A week of daily copies is kept, apart from the others. */
    public const KEEP_DAILY = 7;

    /** Tables that are rebuilt on their own or only hold short-lived data. */
    public const SKIP = [
        'migrations', 'sessions', 'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs',
        'password_reset_tokens', 'invitation_tokens', 'outbox_messages', 'audit_events',
        // A device someone took off their list must not come back with a copy.
        'push_devices', 'push_messages', 'notices',
    ];

    /**
     * Saves a copy now. $reason is "update", "restore", "manual" or "daily". Returns
     * its file name. The oldest ones go, but never $keep: the copy about to be put back.
     */
    public function create(string $reason, ?string $keep = null): string
    {
        LongWork::allow();
        $dir = $this->dir();
        if (! is_dir($dir) && ! @mkdir($dir, 0775, true)) {
            throw new RuntimeException("Cannot create the folder {$dir}.");
        }
        OwnFiles::close($dir);
        // A random part, and the name claimed before writing: two copies in the same second never overwrite each other.
        $name = 'backup-'.CarbonImmutable::now()->format('Ymd-His').'-'.Str::lower(Str::random(6)).'-'.$reason.'.jsonl.gz';
        // Under another name until it is whole: a full disk or a server that stops leave no copy that looks good.
        $part = $dir.'/'.$name.self::UNFINISHED;
        $claim = @fopen($part, 'xb');
        OwnFiles::close($part);
        $file = $claim === false ? false : (fclose($claim) ? @gzopen($part, 'wb6') : false);
        if ($file === false) {
            throw new RuntimeException("Cannot write in {$dir}.");
        }

        try {
            // Everything is read as it was at one moment, while people go on using the app. MySQL and MariaDB
            // have to be asked: the app has them show each query what was saved by then (config/database.php).
            // Inside another transaction they refuse the question; nothing saves a copy from inside one.
            if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true) && DB::transactionLevel() === 0) {
                DB::statement('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
            }
            DB::transaction(function () use ($file, $reason) {
                $this->line($file, [
                    'app' => 'twist-and-click',
                    'format' => DatabaseRestore::FORMAT,
                    'version' => config('dance.version'),
                    'reason' => $reason,
                    'created_at' => CarbonImmutable::now()->toIso8601ZuluString(),
                    'driver' => DB::getDriverName(),
                    // What the database had been through, for MissedDataSteps when it is put back.
                    'migrations' => DB::table('migrations')->orderBy('id')->pluck('migration')->all(),
                ]);
                foreach ($this->tables() as $table) {
                    $this->rows($file, $table);
                }
            }, attempts: 1);
        } catch (Throwable $e) {
            gzclose($file);
            @unlink($part);
            throw $e;
        }
        gzclose($file);
        if (! self::isWhole($part) || ! @rename($part, $dir.'/'.$name)) {
            @unlink($part);
            throw new RuntimeException("Cannot write the whole copy in {$dir}. Is the disk full?");
        }
        $this->prune($keep);

        return $name;
    }

    /**
     * Writes a table's rows, read a hundred at a time (an event's poster is in its row).
     *
     * @param  resource  $file
     */
    private function rows($file, string $table): void
    {
        $write = function ($rows) use ($file, $table) {
            foreach ($rows as $row) {
                $this->line($file, ['t' => $table, 'r' => (array) $row]);
            }
        };
        if (Schema::hasColumn($table, 'id')) {
            // From the last id read: skipping as many rows as were read loses some when others are deleted meanwhile.
            DB::table($table)->chunkById(100, $write);
        } else {
            $query = DB::table($table);
            array_map(fn (string $column) => $query->orderBy($column), Schema::getColumnListing($table));
            $query->chunk(100, $write);
        }
    }

    /**
     * The saved copies, newest first.
     *
     * @return list<array{name: string, size: int, reason: string, created_at: string}>
     */
    public function list(): array
    {
        $files = glob($this->dir().'/backup-*.jsonl.gz') ?: [];
        rsort($files);

        return array_map(fn (string $path) => [
            'name' => basename($path),
            'size' => (int) filesize($path),
            'reason' => Str::of(basename($path))->between('-', '.jsonl')->afterLast('-')->toString(),
            'created_at' => self::savedAt(basename($path))->toIso8601ZuluString(),
        ], $files);
    }

    /** When the newest copy was saved. */
    public function newest(): ?CarbonImmutable
    {
        $name = $this->list()[0]['name'] ?? null;

        return $name === null ? null : self::savedAt($name);
    }

    /** As its name says: a file's own date changes when it is moved or uploaded. */
    private static function savedAt(string $name): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('Ymd-His', substr($name, 7, 15), 'UTC') ?? CarbonImmutable::createFromTimestamp(0);
    }

    /**
     * Whether a gzip file has everything that was written in it: its last four
     * bytes say how long the text is, and one cut short ends with others.
     */
    public static function isWhole(string $path): bool
    {
        $length = 0;
        $file = @gzopen($path, 'rb');
        while ($file !== false && ! gzeof($file) && is_string($text = @gzread($file, 1 << 20)) && $text !== '') {
            $length += strlen($text);
        }
        if ($file !== false) {
            gzclose($file);
        }
        $end = (string) @file_get_contents($path, offset: max(0, (int) @filesize($path) - 4));

        return $length > 0 && strlen($end) === 4 && (unpack('V', $end)[1] ?? null) === $length % (1 << 32);
    }

    /** Full path of a saved copy; null for a name that is not one. */
    public function path(string $name): ?string
    {
        if (! preg_match('/^backup-\d{8}-\d{6}-[a-z0-9]{6}-[a-z]+\.jsonl\.gz$/', $name)) {
            return null;
        }
        $path = $this->dir().'/'.$name;

        return is_file($path) ? $path : null;
    }

    public function delete(string $name): bool
    {
        $path = $this->path($name);

        return $path !== null && @unlink($path);
    }

    /**
     * The tables to copy, each after the tables it points to, so rows can be
     * put back in that order (and deleted in the reverse one).
     *
     * @return list<string>
     */
    public function tables(): array
    {
        // Without naming the database, MySQL also lists the tables of any other one the same user can see.
        $all = Schema::getTableListing(Schema::getCurrentSchemaListing(), schemaQualified: false);
        $tables = array_values(array_diff($all, self::SKIP));
        $parents = [];
        foreach ($tables as $table) {
            $parents[$table] = array_values(array_intersect(
                array_column(Schema::getForeignKeys($table), 'foreign_table'),
                $tables,
            ));
        }
        $sorted = [];
        $visit = function (string $table, array $path = []) use (&$visit, &$sorted, $parents) {
            if (in_array($table, $sorted, true) || in_array($table, $path, true)) {
                return;
            }
            foreach ($parents[$table] as $parent) {
                $visit($parent, [...$path, $table]);
            }
            $sorted[] = $table;
        };
        sort($tables);
        foreach ($tables as $table) {
            $visit($table);
        }

        return $sorted;
    }

    /**
     * Keeps the newest KEEP copies, plus the ones saved before the last update
     * however many were made since: they are the way back from a bad update.
     * When it failed and was tried again, the first of them is the one with
     * the data as it was. The one in $needed stays too.
     */
    private function prune(?string $needed = null): void
    {
        $copies = $this->list();
        $updates = array_values(array_filter($copies, fn (array $copy) => $copy['reason'] === 'update'));
        $last = $updates[0] ?? null;
        $version = $last ? $this->versionOf($last['name']) : null;
        $first = $last;
        foreach ($updates as $copy) {
            if ($this->versionOf($copy['name']) !== $version) {
                break;
            }
            $first = $copy;
        }
        $keep = [$needed, ...array_column(array_filter([$first, $last]), 'name')];
        $spare = fn (bool $daily) => array_values(array_filter(
            $copies,
            fn (array $copy) => ($copy['reason'] === self::DAILY) === $daily && ! in_array($copy['name'], $keep, true),
        ));
        // The daily ones never push out the copies a manager made, nor the other way round.
        foreach ([...array_slice($spare(false), self::KEEP), ...array_slice($spare(true), self::KEEP_DAILY)] as $old) {
            @unlink($this->dir().'/'.$old['name']);
        }
        // Left by a server that stopped half way; one being written now is newer.
        foreach (glob($this->dir().'/backup-*'.self::UNFINISHED) ?: [] as $part) {
            if ((int) @filemtime($part) < time() - 86400) {
                @unlink($part);
            }
        }
    }

    /** The version a copy was saved with, from its first line. */
    private function versionOf(string $name): ?string
    {
        $file = @gzopen($this->dir().'/'.$name, 'rb');
        if ($file === false) {
            return null;
        }
        $meta = json_decode((string) @gzgets($file), true);
        gzclose($file);

        return is_array($meta) ? ($meta['version'] ?? null) : null;
    }

    /**
     * @param  resource  $file
     * @param  array<string, mixed>  $data
     */
    private function line($file, array $data): void
    {
        $text = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n";
        if (gzwrite($file, $text) !== strlen($text)) {
            throw new RuntimeException('Cannot write the copy. Is the disk full?');
        }
    }

    /** Whether PHP can write the compressed copies (the zlib extension, on almost every host). */
    public static function available(): bool
    {
        return function_exists('gzopen');
    }

    private function dir(): string
    {
        return (string) config('dance.backup_path');
    }
}
