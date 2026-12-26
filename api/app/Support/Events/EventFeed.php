<?php

namespace App\Support\Events;

use App\Models\Event;
use App\Models\EventDate;
use App\Models\Setting;
use App\Models\User;
use App\Support\Schedule\ICalendar;

/**
 * The school's events in a student's or teacher's calendar link, unless
 * they turned that off in their profile. A date with no times is an
 * all-day entry; a cancelled event or date shows as cancelled.
 */
class EventFeed
{
    /** @return list<string> */
    public function lines(User $user, string $from, string $to, string $host, string $stamp): array
    {
        if ($user->calendar_events === false) {
            return [];
        }
        $settings = Setting::loaded();
        $tz = $settings->timezone ?? config('app.timezone');
        $school = Setting::schoolName();
        $dates = EventDate::query()->with('event.room')
            ->whereHas('event', fn ($q) => $q->visible())
            ->where('starts_on', '<=', $to)
            ->where(fn ($q) => $q->where('starts_on', '>=', $from)->orWhere('ends_on', '>=', $from))
            ->orderBy('starts_on')->get();

        $lines = [];
        foreach ($dates as $d) {
            /** @var Event $event */
            $event = $d->event;
            $cancelled = $d->cancelled || $event->state->value === 'cancelled';
            $title = $d->note ? $event->name.' · '.$d->note : $event->name;
            $place = $event->room?->name ? $event->room->name.' · '.$school : implode(', ', array_filter([$event->venue, $event->address]));
            $lines = [...$lines, 'BEGIN:VEVENT', 'UID:event-date-'.$d->id.'@'.$host, 'DTSTAMP:'.$stamp, ...$this->when($d, $tz)];
            $lines[] = 'SUMMARY:'.ICalendar::text($cancelled ? __('calendar.cancelled', ['class' => $title]) : $title);
            if ($place !== '') {
                $lines[] = 'LOCATION:'.ICalendar::text($place);
            }
            $about = implode("\n", array_filter([$event->tagline, $event->price, $event->link_url]));
            if ($about !== '') {
                $lines[] = 'DESCRIPTION:'.ICalendar::text($about);
            }
            $lines = [...$lines, 'STATUS:'.($cancelled ? 'CANCELLED' : 'CONFIRMED'), 'TRANSP:'.($cancelled ? 'TRANSPARENT' : 'OPAQUE'), 'END:VEVENT'];
        }

        return $lines;
    }

    /** @return list<string> */
    private function when(EventDate $d, string $tz): array
    {
        $instants = $d->instants($tz);
        if ($instants === null) {
            return [
                'DTSTART;VALUE=DATE:'.$d->starts_on->format('Ymd'),
                'DTEND;VALUE=DATE:'.($d->ends_on ?? $d->starts_on)->addDay()->format('Ymd'),
            ];
        }

        return [
            'DTSTART:'.ICalendar::at($instants[0]),
            'DTEND:'.ICalendar::at($instants[1]),
        ];
    }
}
