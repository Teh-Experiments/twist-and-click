<?php

namespace App\Support\Schedule;

use App\Models\Setting;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\App;

/** The bits of the iCalendar format (RFC 5545) that calendar links and their events share. */
class ICalendar
{
    /**
     * A calendar in the language set for the app.
     *
     * @param  list<string>  $entries  the lines of its entries
     * @param  list<string>  $about  what it says of itself, beyond what every one must
     */
    public static function calendar(array $entries, array $about = []): string
    {
        return self::file([
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Twist and Click//'.self::text(Setting::schoolName()).'//'.strtoupper(App::getLocale()),
            'CALSCALE:GREGORIAN',
            ...$about,
            ...$entries,
            'END:VCALENDAR',
        ]);
    }

    /**
     * How an entry begins: its name, always the same so a calendar app knows
     * it again, and when this was written. It ends in END:VEVENT.
     *
     * @return list<string>
     */
    public static function entry(string $name): array
    {
        $host = parse_url((string) config('app.url'), PHP_URL_HOST) ?: 'twist-and-click';

        return ['BEGIN:VEVENT', 'UID:'.$name.'@'.$host, 'DTSTAMP:'.self::at(CarbonImmutable::now())];
    }

    /** An instant, in UTC. */
    public static function at(CarbonImmutable $instant): string
    {
        return $instant->utc()->format('Ymd\THis\Z');
    }

    /** Escapes text for a value. */
    public static function text(string $value): string
    {
        return str_replace(['\\', ';', ',', "\r\n", "\n", "\r"], ['\\\\', '\;', '\,', '\n', '\n', '\n'], $value);
    }

    /**
     * The file: each line ends in CRLF, and one longer than 75 bytes goes on
     * in the next after a space, without splitting a character.
     *
     * @param  list<string>  $lines
     */
    public static function file(array $lines): string
    {
        return implode("\r\n", array_map(fn (string $line) => self::fold($line), $lines))."\r\n";
    }

    private static function fold(string $line): string
    {
        $out = '';
        // 75 bytes at most, counting the space each line after the first begins with.
        $room = 75;
        while (strlen($line) > $room) {
            $cut = $room;
            while ($cut > 0 && (ord($line[$cut]) & 0xC0) === 0x80) {
                $cut--;
            }
            $out .= substr($line, 0, $cut)."\r\n ";
            $line = substr($line, $cut);
            $room = 74;
        }

        return $out.$line;
    }
}
