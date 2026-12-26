<?php

namespace App\Support\Mail;

use App\Models\ClassSession;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoMode;
use App\Support\System\Installation;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\App;
use Throwable;

/**
 * The school's email account, set by a manager in Settings > System. When it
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

    /** The school's name for the body of an email. */
    public static function school(): string
    {
        return self::text(Setting::schoolName());
    }

    /** The language to write to someone in: theirs, or the school's; never that of whoever caused the email. */
    public static function localeOf(User $user): string
    {
        return $user->locale ?: $user->shown_locale ?: (Setting::loaded()->locale ?? config('app.locale'));
    }

    /** "Tuesday 12 January, 19:00", in the school's time zone and the email's language. */
    public static function when(ClassSession $session, ?string $locale): string
    {
        $tz = Setting::loaded()->timezone ?? config('app.timezone');

        return $session->starts_at->setTimezone($tz)->settings(['locale' => $locale ?? App::getLocale()])->isoFormat(self::dated('dddd D MMMM, HH:mm', $locale));
    }

    /** "Tuesday 12 January", "martes 12 de enero": a day in the email's language, without the year. */
    public static function day(CarbonInterface|string $date, ?string $locale, string $format = 'dddd D MMMM'): string
    {
        return CarbonImmutable::parse($date)->settings(['locale' => $locale ?? App::getLocale()])->isoFormat(self::dated($format, $locale));
    }

    /**
     * "Tuesday 12 January, Tuesday 19 January and Tuesday 2 February".
     *
     * @param  list<string>  $dates
     */
    public static function days(array $dates, ?string $locale, string $format = 'dddd D MMMM'): string
    {
        return collect($dates)->map(fn (string $d) => self::day($d, $locale, $format))->join(', ', ' '.__('mail.and', [], $locale).' ');
    }

    /**
     * "Tuesday, 19:30–20:45 (Big room)". With $plain, for a notification instead of a Markdown email.
     *
     * @param  array{weekday: int, starts_at: string, duration_minutes: int, room: string}  $times
     */
    public static function times(array $times, ?string $locale, bool $plain = false): string
    {
        // 4 January 2027 is a Monday.
        $start = CarbonImmutable::parse('2027-01-04 '.$times['starts_at'])->addDays($times['weekday'] - 1)->settings(['locale' => $locale ?? App::getLocale()]);

        return $start->isoFormat('dddd, HH:mm').'–'.$start->addMinutes($times['duration_minutes'])->format('H:i').' ('.($plain ? self::line($times['room']) : self::text($times['room'])).')';
    }

    /** A date as each language writes it: "12 de enero de 2027", "1er janvier", "Dienstag, 12. Januar". */
    private static function dated(string $format, ?string $locale): string
    {
        return match ($locale ?? App::getLocale()) {
            'es' => str_replace(['D MMMM', 'MMMM YYYY'], ['D [de] MMMM', 'MMMM [de] YYYY'], $format),
            'fr' => str_replace('D MMMM', 'Do MMMM', $format),
            'de' => str_replace(['dddd D', 'D MMMM'], ['dddd, D', 'D. MMMM'], $format),
            default => $format,
        };
    }

    /**
     * Text someone typed (a name, a room, a cancellation note), made safe
     * for a Markdown email: brackets and the other Markdown marks lose their
     * meaning, so "[Confirm your place](https://evil.example)" in a name
     * shows as written instead of becoming a link from the school's own
     * address. It stays on one line, and does not start a list either. HTML is
     * escaped later by Blade and by the Markdown renderer. The plain text version of the email drops the marks (App\Support\Mail\MailMarkdown).
     */
    public static function text(?string $text): string
    {
        $line = preg_replace('/([\\\\`*_\[\]()!#|~])/', '\\\\$1', self::line($text)) ?? '';

        // "- " and "1. " at the start would make a list.
        return preg_replace(['/^([-+=])/', '/^(\d+)\./'], ['\\\\$1', '$1\\\\.'], $line) ?? '';
    }

    /** The same for a subject, which is never Markdown: just on one line. */
    public static function line(?string $text): string
    {
        return trim(preg_replace('/[\p{Cc}\s\x{2028}\x{2029}]+/u', ' ', (string) $text) ?? '');
    }

    /** The same for a note a manager or teacher wrote, keeping its line breaks (two spaces at the end, in Markdown). */
    public static function note(?string $note): ?string
    {
        return $note === null ? null : preg_replace(
            '/[ \t]*\n[ \t]*(?=\S)/',
            "  \n",
            implode("\n", array_map(self::text(...), preg_split('/\R/u', $note) ?: [])),
        );
    }

    /** A page of the app, for links in emails. */
    public static function appUrl(string $path): string
    {
        return rtrim((string) config('app.url'), '/').'/'.ltrim($path, '/');
    }

    /** Where the mail configuration comes from: "app" (Settings) or "file" (api/.env). */
    public static function source(): string
    {
        return Setting::loaded()?->mail_host ? 'app' : 'file';
    }
}
