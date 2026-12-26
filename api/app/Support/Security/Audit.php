<?php

namespace App\Support\Security;

use App\Enums\Role;
use App\Mail\SecurityNotice;
use App\Models\AuditEvent;
use App\Models\User;
use App\Support\Demo\DemoMode;
use App\Support\Mail\Outbox;
use App\Support\Mail\SchoolMail;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

/**
 * The activity log: logins, failed logins and every change that could hand
 * the school's data to someone else (copies of the database, the email
 * account, HTTPS, passwords, emails, two-step login, managers). A quiet
 * intrusion leaves a trace the school can read in Settings > System, which
 * a data-breach report needs. Kept a year. Restoring a database copy does
 * not touch it (DatabaseBackup::SKIP).
 */
class Audit
{
    /** Actions that also email every manager, so a stolen session cannot act unseen. */
    public const NOTIFY = ['backup_downloaded', 'mail_changed', 'manager_added', 'manager_activated'];

    public const KEEP_DAYS = 365;

    /** $about is the manager the action was done to, who is not emailed about it. */
    public static function record(string $action, ?User $user = null, ?string $detail = null, ?User $about = null): void
    {
        try {
            $user ??= auth()->user();
            AuditEvent::query()->create([
                'user_id' => $user?->id,
                'user_name' => $user === null ? null : Str::limit($user->name, 115),
                'action' => $action,
                'detail' => $detail === null ? null : Str::limit($detail, 250),
                'ip' => request()->ip(),
                'created_at' => CarbonImmutable::now(),
            ]);
            if (in_array($action, self::NOTIFY, true)) {
                self::notifyManagers($action, $user, $detail, $about);
            }
        } catch (Throwable $e) {
            // The log must never stop the action it records.
            report($e);
        }
    }

    /**
     * Once a day: from the scheduled task, or without one the first time
     * somebody uses the app that day.
     */
    public static function pruneIfDue(): void
    {
        $day = CarbonImmutable::now()->toDateString();
        if (Cache::add('audit:pruned:'.$day, true, CarbonImmutable::now()->addDays(2))) {
            self::prune();
        }
    }

    public static function prune(): int
    {
        // Health says how long ago a copy was last downloaded, however long that is.
        $download = AuditEvent::query()->where('action', 'backup_downloaded')->latest('created_at')->latest('id')->value('id');

        return AuditEvent::query()->whereKeyNot($download ?? 0)
            ->where('created_at', '<', CarbonImmutable::now()->subDays(self::KEEP_DAYS))->delete();
    }

    /**
     * Straight away, not through the outbox: a changed mail account must not
     * be the one that carries the warning about itself, so callers record
     * "mail_changed" before saving the new account.
     */
    private static function notifyManagers(string $action, ?User $user, ?string $detail, ?User $about): void
    {
        if (DemoMode::enabled() || ! SchoolMail::hasServer()) {
            return;
        }
        $notice = new SecurityNotice($action, $user?->name, $detail, request()->ip());
        foreach (User::query()->where('role', Role::Manager)->where('active', true)->whereKeyNot($about->id ?? 0)->get() as $manager) {
            try {
                Mail::to($manager)->locale(SchoolMail::localeOf($manager))->send(clone $notice);
                app(Outbox::class)->sentAlone($manager, clone $notice, 'security');
            } catch (Throwable $e) {
                report($e);
            }
        }
    }
}
