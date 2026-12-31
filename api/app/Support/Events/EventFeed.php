<?php

namespace App\Support\Events;

use App\Models\Event;
use App\Models\EventDate;
use App\Models\Setting;
use App\Models\User;
use App\Support\Schedule\ICalendar;
use App\Support\Schedule\SchoolClock;
use Illuminate\Support\Collection;

/**
 * The school's events in calendar apps: in a student's or teacher's calendar
 * link, unless they turned that off in their profile, and one event as a file
 * ("Add to my calendar"). A date with no times is an all-day entry; a
 * cancelled event or date shows as cancelled.
 */
class EventFeed
{
    /**
     * The events' part of a calendar link.
     *
     * @return list<string>
     */
    public function lines(User $user, string $from, string $to): array
    {
        if ($user->calendar_events === false) {
            return [];
        }

        return $this->entries(EventDate::query()->with('event.room')
            ->whereHas('event', fn ($q) => $q->visible())
            ->where('starts_on', '<=', $to)
            ->where(fn ($q) => $q->where('starts_on', '>=', $from)->orWhere('ends_on', '>=', $from))
            ->orderBy('starts_on')->get());
    }

    /** One event's dates still on and not over, as a file of their own; null when none is left. */
    public function file(Event $event, string $today): ?string
    {
        $dates = $event->isCancelled() ? collect() : $event->dates()->with('event.room')->get()
            ->filter(fn (EventDate $d) => ! $d->cancelled && ! $d->over($today, $this->timezone()));

        return $dates->isEmpty() ? null : ICalendar::calendar($this->entries($dates));
    }

    /**
     * @param  Collection<int, EventDate>  $dates  with their event and its room
     * @return list<string>
     */
    private function entries(Collection $dates): array
    {
        $school = Setting::schoolName();

        $lines = [];
        foreach ($dates as $d) {
            /** @var Event $event */
            $event = $d->event;
            $cancelled = $d->cancelled || $event->isCancelled();
            $title = $d->note ? $event->name.' · '.$d->note : $event->name;
            $place = $event->room?->name ? $event->room->name.' · '.$school : implode(', ', array_filter([$event->venue, $event->address]));
            $lines = [...$lines, ...ICalendar::entry('event-date-'.$d->id), ...$this->when($d)];
            $lines[] = 'SUMMARY:'.ICalendar::text($cancelled ? __('calendar.cancelled', ['class' => $title]) : $title);
            if ($place !== '') {
                $lines[] = 'LOCATION:'.ICalendar::text($place);
            }
            $about = implode("\n", array_filter([$event->tagline, $event->price, $event->link_url]));
            if ($about !== '') {
                $lines[] = 'DESCRIPTION:'.ICalendar::text($about);
            }
            if ($event->link_url) {
                $lines[] = 'URL:'.$event->link_url;
            }
            $lines = [...$lines, 'STATUS:'.($cancelled ? 'CANCELLED' : 'CONFIRMED'), 'TRANSP:'.($cancelled ? 'TRANSPARENT' : 'OPAQUE'), 'END:VEVENT'];
        }

        return $lines;
    }

    /** @return list<string> */
    private function when(EventDate $d): array
    {
        $instants = $d->instants($this->timezone());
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

    private function timezone(): string
    {
        return app(SchoolClock::class)->timezone();
    }
}
