<?php

namespace App\Support\Recaps;

use App\Models\SessionRecap;
use App\Support\Demo\DemoMode;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;

/** Deletes the recap videos nobody needs any more, once a day. */
class RecapCleanup
{
    /** Hours after which an upload nobody finished is thrown away. */
    private const ABANDONED_HOURS = 24;

    /** Days the videos left without a recap by an older database copy are kept: putting the newer one back needs them. */
    private const SPARED_DAYS = 30;

    private const CLEANED = 'recaps:cleaned';

    public function __construct(
        private readonly SchoolClock $clock,
        private readonly RecapFiles $files,
        private readonly RecapChanges $changes,
    ) {}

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
        $today = $this->clock->today()->toDateString();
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
        $firstDay = RecapAccess::firstDay($this->clock->today())?->toDateString();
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

        return array_values(array_filter(glob($this->files->dir().'/*.mp4') ?: [], fn (string $path) => ! $known->has(basename($path))));
    }
}
