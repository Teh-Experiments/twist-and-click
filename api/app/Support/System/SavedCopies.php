<?php

namespace App\Support\System;

use Carbon\CarbonImmutable;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * The folder with the copies of the database that DatabaseBackup wrote: which
 * there are, which can go. It is api/storage/app/private/backups, which cannot
 * be downloaded from the web (config dance.backup_path).
 */
class SavedCopies
{
    /** What the app calls a copy: when it was saved, a random part and why. Anything else in the folder is not one. */
    private const NAME = '/^backup-\d{8}-\d{6}-[a-z0-9]{6}-[a-z]+\.jsonl\.gz$/';

    /** At the end of a copy's name while it is being written. */
    public const UNFINISHED = '.part';

    /** Copies kept; older ones are deleted. */
    public const KEEP = 5;

    /** The reason of the copy the app saves by itself every day (DailyUpkeep). */
    public const DAILY = 'daily';

    /** A week of daily copies is kept, apart from the others. */
    public const KEEP_DAILY = 7;

    /**
     * The saved copies, newest first.
     *
     * @return list<array{name: string, size: int, reason: string, created_at: string}>
     */
    public function list(): array
    {
        $names = array_map(basename(...), glob($this->dir().'/backup-*.jsonl.gz') ?: []);
        // Schools upload copies to this folder by hand: a file with another name must not stop the rest.
        $names = array_filter($names, fn (string $name) => $this->path($name) !== null);
        rsort($names);

        return array_map(fn (string $name) => [
            'name' => $name,
            'size' => (int) filesize($this->dir().'/'.$name),
            'reason' => Str::of($name)->between('-', '.jsonl')->afterLast('-')->toString(),
            'created_at' => self::savedAt($name)->toIso8601ZuluString(),
        ], $names);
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
        return CarbonImmutable::createFromFormat('Ymd-His', substr($name, 7, 15), 'UTC') ?? throw new RuntimeException("Not a copy: {$name}.");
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
        if (! preg_match(self::NAME, $name)) {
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
     * Keeps the newest KEEP copies, plus the ones saved before the last update
     * however many were made since: they are the way back from a bad update.
     * When it failed and was tried again, the first of them is the one with
     * the data as it was. The one in $needed stays too.
     */
    public function prune(?string $needed = null): void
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

    public function dir(): string
    {
        return (string) config('dance.backup_path');
    }
}
