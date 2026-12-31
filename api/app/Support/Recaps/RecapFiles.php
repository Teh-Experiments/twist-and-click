<?php

namespace App\Support\Recaps;

use App\Models\SessionRecap;
use App\Models\Setting;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * The recap videos on disk: one folder that cannot be opened from the web
 * (config dance.recap_path), each file under a random name. The demo
 * school's recaps all play one clip that ships with the app.
 */
class RecapFiles
{
    /** Stands for the clip in resources/demo, which is never written to or deleted. */
    public const DEMO = 'demo';

    public function dir(): string
    {
        return (string) config('dance.recap_path');
    }

    public function newName(): string
    {
        return Str::lower(Str::random(40)).'.mp4';
    }

    public function path(string $file): string
    {
        return $file === self::DEMO ? resource_path('demo/recap.mp4') : $this->dir().'/'.basename($file);
    }

    public function exists(string $file): bool
    {
        return is_file($this->path($file));
    }

    public function delete(string $file): void
    {
        if ($file !== self::DEMO && $this->exists($file)) {
            @unlink($this->path($file));
        }
    }

    /** Creates the folder if needed. False when the hosting does not let the app write there. */
    public function ready(): bool
    {
        $dir = $this->dir();

        return (is_dir($dir) || @mkdir($dir, 0775, true)) && is_writable($dir);
    }

    /**
     * Writes one piece at the end of a file being uploaded, which must hold
     * exactly $at bytes of good data: anything after them is left from a
     * piece that was cut off.
     *
     * @param  non-negative-int  $at
     */
    public function append(string $file, int $at, string $bytes): void
    {
        $handle = $this->ready() ? @fopen($this->path($file), 'cb') : false;
        if ($handle === false) {
            throw new RuntimeException("Cannot write in {$this->dir()}.");
        }
        try {
            $written = ftruncate($handle, $at) && fseek($handle, $at) === 0 ? @fwrite($handle, $bytes) : false;
            if ($written !== strlen($bytes) || ! fflush($handle)) {
                throw new RuntimeException('The video could not be saved: the disk may be full.');
            }
        } finally {
            fclose($handle);
        }
    }

    /** Part of a file, from byte $from to byte $to. */
    public function read(string $file, int $from, int $to): string
    {
        return (string) file_get_contents($this->path($file), offset: $from, length: max(0, $to - $from + 1));
    }

    /** Bytes the school's recaps take, counting what running uploads will need. */
    public function used(): int
    {
        return (int) SessionRecap::query()->where('file', '!=', self::DEMO)->sum('size');
    }

    public static function limit(): int
    {
        return (Setting::loaded()->recap_space_mb ?? 0) * 1024 * 1024;
    }
}
