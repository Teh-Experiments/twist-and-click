/** School events beyond the weekly classes, as the API sends them (GET events, manager/events). */

export type EventKind =
  | 'social'
  | 'party'
  | 'practice'
  | 'workshop'
  | 'festival'
  | 'open_class'
  | 'talk'
  | 'show'
  | 'other';

/** Students and teachers see published and cancelled events; drafts are the managers' own. */
export type EventState = 'draft' | 'published' | 'cancelled';

/** The words on the main button, which opens the school's own form or ticket page. */
export type EventLinkLabel = 'sign_up' | 'tickets' | 'info';

/** One date: a day or a run of days, with optional times ("HH:MM", the end may be after midnight). */
export interface EventDate {
  id: number;
  starts_on: string;
  ends_on: string | null;
  starts_at: string | null;
  ends_at: string | null;
  note: string | null;
  cancelled: boolean;
}

export interface SchoolEvent {
  id: number;
  name: string;
  kind: EventKind;
  state: EventState;
  tagline: string | null;
  description: string | null;
  /** A room of the school, or else a place elsewhere (venue, address). */
  room: { id: number; name: string } | null;
  venue: string | null;
  address: string | null;
  map_url: string | null;
  price: string | null;
  audience: string | null;
  hosts: string | null;
  link: { url: string; label: EventLinkLabel } | null;
  extra: { url: string; label: string } | null;
  poster_url: string | null;
  published_at: string | null;
  dates: EventDate[];
  /** The next date that is not cancelled and not over. */
  next: EventDate | null;
  last_day: string | null;
  /** Every date is behind us (an event with no dates is never past). */
  past: boolean;
}

/** What students and teachers get: the events and their own settings for them. */
export interface EventsList {
  data: SchoolEvent[];
  /** When the reader last opened the Events page. */
  seen_at: string | null;
  calendar: boolean;
}

export type EventDateInput = Omit<EventDate, 'id'> & { id: number | null };

/** What the manager's form sends. A poster is a data URL; null takes it away, absent keeps it. */
export interface EventInput {
  name: string;
  kind: EventKind;
  /** Absent keeps the one it has. A new event says which. */
  state?: EventState;
  tagline: string | null;
  description: string | null;
  room_id: number | null;
  venue: string | null;
  address: string | null;
  map_url: string | null;
  price: string | null;
  audience: string | null;
  hosts: string | null;
  link_url: string | null;
  link_label: EventLinkLabel | null;
  extra_url: string | null;
  extra_label: string | null;
  poster?: string | null;
  dates: EventDateInput[];
  /** Email the students about it. */
  notify?: boolean;
}

/** A class in the same room at the same time, or a holiday, on one of the dates. */
export interface EventConflict {
  date: string;
  kind: 'class' | 'event' | 'holiday';
  name: string;
  session_id?: number;
}
