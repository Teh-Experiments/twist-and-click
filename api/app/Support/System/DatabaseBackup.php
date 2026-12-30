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
 * one JSON line per row. SavedCopies keeps them; DatabaseRestore puts one back.
 */
class DatabaseBackup
{
    /** Tables that are rebuilt on their own or only hold short-lived data. */
    public const SKIP = [
        'migrations', 'sessions', 'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs',
        'password_reset_tokens', 'invitation_tokens', 'outbox_messages', 'audit_events',
        // A device someone took off their list must not come back with a copy.
        'push_devices', 'push_messages', 'notices',
    ];

    public function __construct(private readonly SavedCopies $saved) {}

    /**
     * Saves a copy now. $reason is "update", "restore", "manual" or "daily". Returns
     * its file name. The oldest ones go, but never $keep: the copy about to be put back.
     */
    public function create(string $reason, ?string $keep = null): string
    {
        LongWork::allow();
        $dir = $this->saved->dir();
        if (! is_dir($dir) && ! @mkdir($dir, 0775, true)) {
            throw new RuntimeException("Cannot create the folder {$dir}.");
        }
        OwnFiles::close($dir);
        // A random part, and the name claimed before writing: two copies in the same second never overwrite each other.
        $name = 'backup-'.CarbonImmutable::now()->format('Ymd-His').'-'.Str::lower(Str::random(6)).'-'.$reason.'.jsonl.gz';
        // Under another name until it is whole: a full disk or a server that stops leave no copy that looks good.
        $part = $dir.'/'.$name.SavedCopies::UNFINISHED;
        $claim = @fopen($part, 'xb');
        if ($claim !== false) {
            fclose($claim);
        }
        OwnFiles::close($part);
        $file = $claim === false ? false : @gzopen($part, 'wb6');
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
        if (! SavedCopies::isWhole($part) || ! @rename($part, $dir.'/'.$name)) {
            @unlink($part);
            throw new RuntimeException("Cannot write the whole copy in {$dir}. Is the disk full?");
        }
        $this->saved->prune($keep);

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
            foreach (Schema::getColumnListing($table) as $column) {
                $query->orderBy($column);
            }
            $query->chunk(100, $write);
        }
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
}
