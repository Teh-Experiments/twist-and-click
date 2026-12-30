<?php

namespace App\Http\Middleware;

use App\Support\Attendance\SpotAlerts;
use App\Support\Mail\Outbox;
use App\Support\Push\PushQueue;
use App\Support\Recaps\RecapCleanup;
use App\Support\Schedule\ScheduleChanges;
use App\Support\Security\Audit;
use App\Support\System\DailyUpkeep;
use App\Support\System\DatabaseStatus;
use App\Support\System\GuestSessions;
use App\Support\System\HttpsRule;
use App\Support\System\Installation;
use App\Support\System\ScheduledTask;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * On hosting without a scheduled task (cron), the open spot emails are
 * checked, the outbox is sent, old recap videos and activity log entries
 * are deleted and the daily copy of the database is saved while people use
 * the app instead, after the response is sent.
 * Weekly classes whose new times start today are moved here with a scheduled
 * task too: it is one query a day.
 */
class RunDueTasks
{
    public function __construct(
        private readonly SpotAlerts $alerts,
        private readonly Outbox $outbox,
        private readonly PushQueue $phones,
        private readonly DatabaseStatus $status,
        private readonly HttpsRule $https,
        private readonly RecapCleanup $recaps,
        private readonly ScheduleChanges $schedule,
        private readonly DailyUpkeep $upkeep,
        private readonly GuestSessions $guests,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        // Only for signed-in people, so the login page and bots cost nothing.
        if ($request->user() && Installation::isInstalled() && ! $this->status->updateRequired()) {
            $this->alerts->runIfDue();
            $this->schedule->applyDueOnce();
            // An uploaded version replaces the .htaccess: put "Force HTTPS" back.
            $this->https->ensure();
            if (! ScheduledTask::runs()) {
                $this->phones->sendIfDue();
                $this->outbox->sendIfDue();
                defer(fn () => rescue(fn () => $this->recaps->cleanIfDue()));
                defer(fn () => rescue(fn () => Audit::pruneIfDue()));
                defer(fn () => rescue(fn () => $this->upkeep->runIfDue()));
                defer(fn () => rescue(fn () => $this->guests->trimIfDue()));
            }
        }

        return $response;
    }
}
