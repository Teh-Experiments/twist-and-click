<?php

namespace App\Support\Recaps;

use App\Models\SessionRecap;
use App\Models\Setting;
use App\Support\Demo\DemoMode;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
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

    /** Hours after which an upload nobody finished is thrown away. */
    private const ABANDONED_HOURS = 24;

    /** Days the videos left without a recap by an older database copy are kept: putting the newer one back needs them. */
    private const SPARED_DAYS = 30;

    private const CLEANED = 'recaps:cleaned';

    public function __construct(private readonly SessionScheduler $scheduler, private readonly RecapChanges $changes) {}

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

    /**
     * The cleanup, at the first chance of each day: the first run of the
     * scheduled task, whatever minute the hosting starts it at, or without
     * one the first time somebody uses the app.
     */
    public function cleanIfDue(): void
    {
        // The public demo has none of its own, and the files there may be are not the visitor's.
        if (DemoMode::enabled()) {
            return;
        }
        $today = $this->scheduler->today()->toDateString();
        if (Cache::add(self::CLEANED.':'.$today, true, CarbonImmutable::now()->addDays(2))) {
            $this->clean();
        }
    }

    /**
     * Deletes the videos past their last day (the notes stay), the uploads nobody finished,
     * and the files left behind when a class or term was deleted (the ones
     * an older database copy left behind, later: see spareLeftBehind).
     */
    public function clean(): void
    {
        SessionRecap::query()->where('state', SessionRecap::UPLOADING)
            ->where('updated_at', '<', CarbonImmutable::now()->subHours(self::ABANDONED_HOURS))
            ->get()->each->delete();
        $firstDay = RecapAccess::firstDay($this->scheduler->today())?->toDateString();
        if ($firstDay !== null) {
            SessionRecap::query()->where('state', SessionRecap::READY)->whereNotNull('file')
                ->whereHas('session', fn ($q) => $q->where('date', '<', $firstDay))
                ->get()->each(fn (SessionRecap $r) => $this->changes->removeVideo($r));
        }

        foreach ($this->leftBehind() as $path) {
            // An hour of grace, for a file whose row is being saved right now.
            if ((int) @filemtime($path) < time() - 3600) {
                @unlink($path);
            }
        }
    }

    /**
     * After an older database copy is put back, the newer videos have no
     * recap any more. Dated days from now, the cleanup leaves them until then.
     */
    public function spareLeftBehind(): void
    {
        foreach ($this->leftBehind() as $path) {
            @touch($path, time() + self::SPARED_DAYS * 86400);
        }
    }

    /** @return list<string> the videos no recap has */
    private function leftBehind(): array
    {
        $known = SessionRecap::query()->whereNotNull('file')->pluck('file')->flip();

        return array_values(array_filter(glob($this->dir().'/*.mp4') ?: [], fn (string $path) => ! $known->has(basename($path))));
    }
}
