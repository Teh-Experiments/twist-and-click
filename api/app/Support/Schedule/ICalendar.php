<?php

namespace App\Support\Schedule;

use Carbon\CarbonImmutable;

/** The bits of the iCalendar format (RFC 5545) that calendar links and their events share. */
class ICalendar
{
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
        return implode("\r\n", array_map(self::fold(...), $lines))."\r\n";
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
