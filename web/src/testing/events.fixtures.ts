import { EventDate, EventsList, SchoolEvent } from '../app/core/models/event.model';

/** One date of an event: a Friday evening unless told otherwise. */
export function eventDate(over: Partial<EventDate> = {}): EventDate {
  return {
    id: 1,
    starts_on: '2026-12-18',
    ends_on: null,
    starts_at: '20:00',
    ends_at: '22:30',
    note: null,
    cancelled: false,
    ...over,
  };
}

/** A published social in the school's main room, with one date. */
export function schoolEvent(over: Partial<SchoolEvent> = {}): SchoolEvent {
  const dates = over.dates ?? [eventDate()];
  return {
    id: 7,
    name: 'Friday social',
    kind: 'social',
    state: 'published',
    tagline: 'Dance till late',
    description: null,
    room: { id: 1, name: 'Main room' },
    venue: null,
    address: null,
    map_url: null,
    price: null,
    audience: null,
    hosts: null,
    link: null,
    extra: null,
    poster_url: null,
    published_at: '2026-12-01T10:00:00Z',
    next: dates.find((d) => !d.cancelled) ?? null,
    last_day: dates.length ? dates[dates.length - 1].starts_on : null,
    past: false,
    ...over,
    dates,
  };
}

export function eventsList(over: Partial<EventsList> = {}): EventsList {
  return { data: [schoolEvent()], seen_at: null, calendar: true, ...over };
}
