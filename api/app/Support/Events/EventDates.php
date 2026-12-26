<?php

namespace App\Support\Events;

use App\Models\EventDate;
use App\Support\Mail\SchoolMail;

/** An event's dates in words, for emails: "Friday 11 December, 20:00–22:30". */
class EventDates
{
    public static function describe(EventDate $d, string $locale): string
    {
        $day = fn (string $date, string $format) => SchoolMail::day($date, $locale, $format);
        $text = $d->ends_on
            ? $day($d->starts_on->toDateString(), 'D MMMM').' – '.$day($d->ends_on->toDateString(), 'D MMMM YYYY')
            : $day($d->starts_on->toDateString(), 'dddd D MMMM');
        if ($d->starts_at) {
            $text .= ', '.$d->starts_at.($d->ends_at ? '–'.$d->ends_at : '');
        }

        return $text;
    }
}
