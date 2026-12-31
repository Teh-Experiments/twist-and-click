<?php

namespace App\Support\Mail;

use App\Models\ClassSession;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\App;

/** Dates and times as an email says them, in its language. */
class MailDates
{
    /** "Tuesday 12 January, 19:00", in the school's time zone and the email's language. */
    public static function when(ClassSession $session, ?string $locale): string
    {
        $tz = app(SchoolClock::class)->timezone();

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

        return $start->isoFormat('dddd, HH:mm').'–'.$start->addMinutes($times['duration_minutes'])->format('H:i').' ('.($plain ? MailText::line($times['room']) : MailText::text($times['room'])).')';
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
}
