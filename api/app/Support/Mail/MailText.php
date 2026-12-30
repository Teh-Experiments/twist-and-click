<?php

namespace App\Support\Mail;

use App\Models\Setting;

/** What goes into the text of an email: words someone typed, the school's name and links into the app. */
class MailText
{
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
            implode("\n", array_map(fn (string $line) => self::text($line), preg_split('/\R/u', $note) ?: [])),
        );
    }

    /** The school's name for the body of an email. */
    public static function school(): string
    {
        return self::text(Setting::schoolName());
    }

    /** A page of the app, for links in emails. */
    public static function appUrl(string $path): string
    {
        return rtrim((string) config('app.url'), '/').'/'.ltrim($path, '/');
    }
}
