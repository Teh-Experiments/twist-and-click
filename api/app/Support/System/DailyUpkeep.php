<?php

namespace App\Support\System;

use App\Support\Demo\DemoMode;
use App\Support\Mail\Outbox;
use App\Support\Partners\BulletinBoard;
use App\Support\Privacy\FormerStudents;
use App\Support\Push\Notices;
use App\Support\Push\PushDevices;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Support\Facades\Cache;

/**
 * What the app does for itself once a day, from the scheduled task or,
 * without one, the first time somebody uses the app that day: it saves a
 * copy of the database, closes its secret files to other hosting accounts,
 * deletes the sent emails, the notices and the bulletin board's posts of over a
 * month ago and, where the school asked for it, deletes the personal data of
 * students who left long ago.
 */
class DailyUpkeep
{
    public function __construct(
        private readonly DatabaseBackup $backups,
        private readonly OwnFiles $files,
        private readonly FormerStudents $former,
        private readonly SessionScheduler $scheduler,
    ) {}

    public function runIfDue(): void
    {
        // The public demo keeps no copies and has no real people.
        if (DemoMode::enabled() || ! config('dance.daily_upkeep')) {
            return;
        }
        $today = $this->scheduler->today()->toDateString();
        if (! Cache::add('upkeep:'.$today, true, now()->addDays(2))) {
            return;
        }
        // Each on its own: a full disk must not keep the rest from running.
        // The copy first, so it still holds what is deleted after it.
        rescue(fn () => $this->backups->create('daily'));
        rescue(fn () => $this->files->closeAll());
        rescue(fn () => Outbox::prune());
        rescue(fn () => Notices::prune());
        rescue(fn () => PushDevices::prune());
        rescue(fn () => BulletinBoard::prune());
        rescue(fn () => $this->former->eraseDue());
    }
}
