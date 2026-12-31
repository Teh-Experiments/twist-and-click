<?php

namespace App\Support\Mail;

use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoMode;
use App\Support\System\Installation;
use Throwable;

/**
 * The school's email account, set by a manager in Settings > Email. When it
 * is filled in, it replaces the MAIL_ values of api/.env; when it is empty,
 * api/.env is used as before.
 */
class SchoolMail
{
    /** Copies the account from the settings into the mail configuration. */
    public static function apply(): void
    {
        if (! Installation::isInstalled()) {
            return;
        }
        // Visitors of the public demo could type anyone's address: emails go nowhere, not
        // even to the log, which they could fill.
        if (DemoMode::enabled()) {
            config(['mail.default' => 'array']);

            return;
        }

        try {
            $settings = Setting::loaded();
        } catch (Throwable) {
            // No database yet, or an update is pending: keep api/.env.
            return;
        }

        // With "Force HTTPS" on, links in emails use https even if api/.env says http.
        if ($settings?->force_https) {
            config(['app.url' => preg_replace('#^http://#', 'https://', (string) config('app.url'))]);
        }

        // Emails are headed and signed with the school's name as it is now, not as it was when installed.
        if ($settings?->school_name) {
            config(['app.name' => $settings->school_name]);
        }

        if (! $settings?->mail_host) {
            return;
        }

        $port = $settings->mail_port ?: 587;
        config([
            'mail.default' => 'smtp',
            'mail.mailers.smtp.url' => null,
            'mail.mailers.smtp.host' => $settings->mail_host,
            'mail.mailers.smtp.port' => $port,
            // 465 is SSL from the start; other ports switch to TLS when the server offers it.
            'mail.mailers.smtp.scheme' => $port === 465 ? 'smtps' : 'smtp',
            'mail.mailers.smtp.username' => $settings->mail_username,
            'mail.mailers.smtp.password' => $settings->mail_password,
            // A wrong server should fail in seconds, not hang the page.
            'mail.mailers.smtp.timeout' => 15,
            'mail.from.address' => $settings->mail_from_address ?: $settings->mail_username,
            'mail.from.name' => $settings->mail_from_name ?: $settings->school_name,
        ]);
    }

    /**
     * Whether an email can be handed over at all: until the school sets up its
     * account there is no server, and every try would only fill the error log.
     * "log" and "array" always take them.
     */
    public static function hasServer(): bool
    {
        self::apply();

        return config('mail.default') !== 'smtp' || filled(config('mail.mailers.smtp.host'));
    }

    /** Whether emails really leave the server: "log" and "array" keep them; smtp needs a host. */
    public static function configured(): bool
    {
        // The school's own account counts, whoever asks first.
        self::apply();

        return match ((string) config('mail.default')) {
            'log', 'array' => false,
            'smtp' => filled(config('mail.mailers.smtp.host')),
            default => true,
        };
    }

    /** The language to write to someone in: theirs, or the school's; never that of whoever caused the email. */
    public static function localeOf(User $user): string
    {
        return $user->locale ?: $user->shown_locale ?: (Setting::loaded()->locale ?? config('app.locale'));
    }

    /** Where the mail configuration comes from: "app" (Settings) or "file" (api/.env). */
    public static function source(): string
    {
        return Setting::loaded()?->mail_host ? 'app' : 'file';
    }
}
