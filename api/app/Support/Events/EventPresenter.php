<?php

namespace App\Support\Events;

use App\Models\Event;
use App\Models\EventDate;
use App\Models\Setting;

/**
 * An event as the app shows it: its fields, its dates, the next date still
 * to come, and whether it is over. "Today" is the school's.
 */
class EventPresenter
{
    /** What lists load with an event: never the poster's image itself. */
    public const WITH = ['dates', 'room:id,name', 'poster:id,event_id,fingerprint'];

    /** @return array<string, mixed> */
    public function present(Event $event, string $today): array
    {
        $event->loadMissing(self::WITH);
        $dates = $event->dates;
        $timezone = Setting::loaded()->timezone ?? config('app.timezone');
        $next = $dates->first(fn (EventDate $d) => ! $d->cancelled && ! $d->over($today, $timezone));
        $lastDay = $dates->map(fn (EventDate $d) => $d->lastDay())->max();

        return [
            'id' => $event->id,
            'name' => $event->name,
            'kind' => $event->kind->value,
            'state' => $event->state->value,
            'tagline' => $event->tagline,
            'description' => $event->description,
            'room' => $event->room ? ['id' => $event->room->id, 'name' => $event->room->name] : null,
            'venue' => $event->venue,
            'address' => $event->address,
            'map_url' => $event->map_url,
            'price' => $event->price,
            'audience' => $event->audience,
            'hosts' => $event->hosts,
            /** @var array{url: string, label: 'sign_up'|'tickets'|'info'}|null */
            'link' => $event->link_url ? ['url' => $event->link_url, 'label' => $event->link_label->value ?? 'info'] : null,
            /** @var array{url: string, label: string}|null */
            'extra' => $event->extra_url ? ['url' => $event->extra_url, 'label' => $event->extra_label] : null,
            'poster_url' => $event->poster ? 'api/events/'.$event->id.'/poster?v='.$event->poster->fingerprint : null,
            'published_at' => $event->published_at?->toIso8601String(),
            'dates' => $dates->map(fn (EventDate $d) => $this->date($d))->values()->all(),
            // The next date that is not cancelled and not over; null when none is left.
            'next' => $next ? $this->date($next) : null,
            /** @var string|null */
            'last_day' => $lastDay,
            // Every date is behind us. An event with no dates yet is never past.
            'past' => $dates->isNotEmpty() && $dates->every(fn (EventDate $d) => $d->over($today, $timezone)),
        ];
    }

    /** @return array{id: int, starts_on: string, ends_on: string|null, starts_at: string|null, ends_at: string|null, note: string|null, cancelled: bool} */
    public function date(EventDate $d): array
    {
        return [
            'id' => $d->id,
            'starts_on' => $d->starts_on->toDateString(),
            'ends_on' => $d->ends_on?->toDateString(),
            'starts_at' => $d->starts_at,
            'ends_at' => $d->ends_at,
            'note' => $d->note,
            'cancelled' => $d->cancelled,
        ];
    }
}
