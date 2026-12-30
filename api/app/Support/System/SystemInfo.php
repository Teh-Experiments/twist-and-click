<?php

namespace App\Support\System;

use App\Models\Setting;
use App\Support\Demo\DemoMode;
use App\Support\Demo\DemoSchool;
use App\Support\Mail\SchoolMail;
use Illuminate\Support\Facades\DB;

/** What Settings > System shows: the version, the database, the email account and the switches. */
class SystemInfo
{
    public function __construct(
        private readonly DatabaseStatus $status,
        private readonly DemoSchool $demo,
        private readonly HttpsRule $https,
        private readonly UpdateCheck $updates,
    ) {}

    /** @return array<string, mixed> */
    public function present(): array
    {
        SchoolMail::apply();
        $mailer = (string) config('mail.default');
        $settings = Setting::current();

        return [
            'version' => config('dance.version'),
            'updates' => [
                // Whether this install can check (a release with an update address) and the school allows it.
                'available' => filled(config('dance.update_url')),
                'enabled' => (bool) $settings->update_check,
                'newer' => $this->updates->newer(),
            ],
            // The "Source code" link, and the school's own address when it changed the code.
            'source' => ['url' => $settings->sourceUrl(), 'own' => $settings->source_url],
            // Server details are not shown to demo visitors.
            'php' => DemoMode::enabled() ? null : PHP_VERSION,
            'database' => [
                'driver' => DB::connection()->getDriverName(),
                'version' => DemoMode::enabled() ? null : $this->status->version(),
                'pending_migrations' => $this->status->pendingMigrations(),
            ],
            'mail' => [
                'mailer' => $mailer,
                'configured' => SchoolMail::configured(),
                /** @var string|null */
                'from' => config('mail.from.address'),
                'source' => SchoolMail::source(),
                // The account saved in Settings; the password is never sent back.
                'account' => [
                    'mail_host' => $settings->mail_host,
                    'mail_port' => $settings->mail_port,
                    'mail_username' => $settings->mail_username,
                    'mail_from_address' => $settings->mail_from_address,
                    'mail_from_name' => $settings->mail_from_name,
                    'mail_hourly_limit' => $settings->mail_hourly_limit,
                    'mail_daily_limit' => $settings->mail_daily_limit,
                    'has_password' => filled($settings->mail_password),
                ],
            ],
            'demo_data' => $this->demo->isLoaded(),
            // The school's own students who lose their enrolments when the example goes.
            'demo_own_students' => $this->demo->ownStudents(),
            'https' => [
                'enabled' => (bool) $settings->force_https,
                // Apache install from the release zip: the app can write its .htaccess.
                'available' => $this->https->writable(),
                /** @var bool */
                'secure' => request()->isSecure(),
            ],
            // When the hosting's scheduled task (cron) last ran; null if never.
            'cron' => ['last_run' => ScheduledTask::lastSeen()?->toIso8601ZuluString()],
        ];
    }
}
