import {
  EventInput,
  EventLinkLabel,
  EventKind,
  EventState,
  SchoolEvent,
} from '../../../../core/models/event.model';
import { changesOf } from '../../../../shared/changes.utils';

/** One date as the form edits it: empty strings for what is not set. */
export interface DateForm {
  id: number | null;
  starts_on: string;
  ends_on: string;
  starts_at: string;
  ends_at: string;
  note: string;
  cancelled: boolean;
}

export type PlaceKind = 'room' | 'outside';

export interface EventForm {
  name: string;
  kind: EventKind;
  tagline: string;
  description: string;
  place: PlaceKind;
  room_id: number | null;
  venue: string;
  address: string;
  map_url: string;
  price: string;
  audience: string;
  hosts: string;
  link_url: string;
  link_label: EventLinkLabel;
  extra_url: string;
  extra_label: string;
  dates: DateForm[];
  notify: boolean;
}

/** What to say after saving: that students see it now, and that some were emailed. */
export function savedKey(published: boolean, emailed: number | null | undefined): string {
  if (published) return emailed ? 'events.form.publishedTold' : 'events.form.published';
  return emailed ? 'events.form.savedTold' : 'common.saved';
}

export function emptyDate(starts_on = ''): DateForm {
  return {
    id: null,
    starts_on,
    ends_on: '',
    starts_at: '',
    ends_at: '',
    note: '',
    cancelled: false,
  };
}

/** The form for an event, or a blank one in the first room (or outside, with no rooms). */
export function formOf(e: SchoolEvent | null, firstRoom: number | null): EventForm {
  return {
    name: e?.name ?? '',
    kind: e?.kind ?? 'social',
    tagline: e?.tagline ?? '',
    description: e?.description ?? '',
    place: e ? (e.room ? 'room' : 'outside') : firstRoom ? 'room' : 'outside',
    room_id: e ? (e.room?.id ?? null) : firstRoom,
    venue: e?.venue ?? '',
    address: e?.address ?? '',
    map_url: e?.map_url ?? '',
    price: e?.price ?? '',
    audience: e?.audience ?? '',
    hosts: e?.hosts ?? '',
    link_url: e?.link?.url ?? '',
    link_label: e?.link?.label ?? 'sign_up',
    extra_url: e?.extra?.url ?? '',
    extra_label: e?.extra?.label ?? '',
    dates: (e?.dates ?? []).map((d) => ({
      id: d.id,
      starts_on: d.starts_on,
      ends_on: d.ends_on ?? '',
      starts_at: d.starts_at ?? '',
      ends_at: d.ends_at ?? '',
      note: d.note ?? '',
      cancelled: d.cancelled,
    })),
    notify: false,
  };
}

/**
 * An end at or before the start is the next morning, as long as the night
 * takes at most twelve hours: "22:00 to 02:00" is, "20:00 to 18:00" is a
 * mistake, unless a last day says when it ends.
 */
export function endsThatNight(d: Pick<DateForm, 'starts_at' | 'ends_at' | 'ends_on'>): boolean {
  if (!d.starts_at || !d.ends_at || d.ends_on || d.ends_at > d.starts_at) return true;
  return 24 * 60 - (minutes(d.starts_at) - minutes(d.ends_at)) <= 12 * 60;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const text = (v: string) => (v.trim() === '' ? null : v.trim());

/** What the API takes, in the given state; the place is a room or somewhere else, not both. */
export function inputOf(f: EventForm, state: EventState): EventInput {
  const inRoom = f.place === 'room' && f.room_id !== null;
  return {
    name: f.name.trim(),
    kind: f.kind,
    state,
    tagline: text(f.tagline),
    description: text(f.description),
    room_id: inRoom ? f.room_id : null,
    venue: inRoom ? null : text(f.venue),
    address: inRoom ? null : text(f.address),
    map_url: inRoom ? null : text(f.map_url),
    price: text(f.price),
    audience: text(f.audience),
    hosts: text(f.hosts),
    link_url: text(f.link_url),
    link_label: text(f.link_url) ? f.link_label : null,
    extra_url: text(f.extra_url),
    extra_label: text(f.extra_url) ? text(f.extra_label) : null,
    // Plain rows: the form tags each row for tracking.
    dates: f.dates.map((d) => ({
      id: d.id,
      starts_on: d.starts_on,
      ends_on: d.ends_on || null,
      starts_at: d.starts_at || null,
      ends_at: d.starts_at ? d.ends_at || null : null,
      note: text(d.note),
      cancelled: d.cancelled,
    })),
    notify: f.notify,
  };
}

/**
 * What the form changes in a saved event, so that saving a page opened earlier
 * does not undo what another manager has changed since.
 */
export function changesIn(
  f: EventForm,
  state: EventState,
  saved: SchoolEvent,
): Partial<EventInput> {
  const input = inputOf(f, state);
  const { extra_url, extra_label, notify } = input;
  const changes = changesOf(input, inputOf(formOf(saved, null), saved.state));
  // The API checks these two together.
  const extra = 'extra_url' in changes || 'extra_label' in changes;
  return { ...changes, ...(extra ? { extra_url, extra_label } : {}), notify };
}

/** The event as students would see it, for the preview beside the form. */
export function previewOf(
  f: EventForm,
  state: EventState,
  rooms: { id: number; name: string }[],
  poster: string | null,
  today: string,
): SchoolEvent {
  const input = inputOf(f, state);
  const room = rooms.find((r) => r.id === input.room_id) ?? null;
  const dates = input.dates
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.starts_on))
    .map((d, i) => ({ ...d, id: d.id ?? -1 - i }))
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  const last =
    dates
      .map((d) => d.ends_on ?? d.starts_on)
      .sort()
      .pop() ?? null;
  return {
    ...input,
    state,
    id: 0,
    room: room ? { id: room.id, name: room.name } : null,
    link: input.link_url ? { url: input.link_url, label: input.link_label ?? 'info' } : null,
    extra: input.extra_url ? { url: input.extra_url, label: input.extra_label ?? '' } : null,
    poster_url: poster,
    published_at: null,
    dates,
    next: dates.find((d) => !d.cancelled && (d.ends_on ?? d.starts_on) >= today) ?? null,
    last_day: last,
    past: last !== null && last < today,
  };
}
