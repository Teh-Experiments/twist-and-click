import { EventDate, SchoolEvent } from '../../core/models/event.model';
import { addDays, formatDate } from '../dates.utils';

type DateLike = Pick<EventDate, 'starts_on' | 'ends_on' | 'starts_at' | 'ends_at'>;

/** One date of an event on a list: the event and that date. */
export interface EventOccurrence {
  event: SchoolEvent;
  date: EventDate;
}

/** "Fri 11 Dec · 20:00–22:30", "Sat 12 Dec", "23 – 25 Apr 2027". */
export function eventDateLabel(d: DateLike, lang: string): string {
  const short = (iso: string, o: Intl.DateTimeFormatOptions) =>
    formatDate(iso, lang, o).replace('.', '');
  let text = d.ends_on
    ? `${short(d.starts_on, { day: 'numeric', month: 'short' })} – ${short(d.ends_on, { day: 'numeric', month: 'short', year: 'numeric' })}`
    : short(d.starts_on, { weekday: 'short', day: 'numeric', month: 'short' });
  if (d.starts_at) text += ` · ${d.starts_at}${d.ends_at ? '–' + d.ends_at : ''}`;
  return text;
}

/** The last day a date covers. */
export function lastDayOf(d: Pick<EventDate, 'starts_on' | 'ends_on'>): string {
  return d.ends_on ?? d.starts_on;
}

/** Dates still to come (not cancelled) after the next one. */
export function moreDates(e: SchoolEvent, today: string): number {
  return e.dates.filter((d) => !d.cancelled && lastDayOf(d) >= today && d.id !== e.next?.id).length;
}

/**
 * Every date of these events that touches the days from `from` to `to`, in
 * order; an event cancelled as a whole marks all its dates cancelled.
 */
export function occurrences(events: SchoolEvent[], from: string, to: string): EventOccurrence[] {
  return events
    .flatMap((event) =>
      event.dates
        .filter((d) => d.starts_on <= to && lastDayOf(d) >= from)
        .map((d) => ({
          event,
          date: event.state === 'cancelled' ? { ...d, cancelled: true } : d,
        })),
    )
    .sort(
      (a, b) =>
        a.date.starts_on.localeCompare(b.date.starts_on) ||
        (a.date.starts_at ?? '').localeCompare(b.date.starts_at ?? ''),
    );
}

/** The dates that are on a given day (a festival covers each of its days). */
export function onDay(list: EventOccurrence[], day: string): EventOccurrence[] {
  return list.filter((o) => o.date.starts_on <= day && lastDayOf(o.date) >= day);
}

/** The next dates in the coming `days` days, not cancelled: for Home and Today. */
export function nextDates(events: SchoolEvent[], today: string, days = 30, max = 3) {
  return occurrences(events, today, addDays(today, days - 1))
    .filter((o) => !o.date.cancelled)
    .slice(0, max);
}

/** Students' Events page: coming up by next date, then dates to be announced, then past ones. */
export function studentGroups(events: SchoolEvent[]) {
  const key = (e: SchoolEvent) => (e.next ?? e.dates[0])?.starts_on ?? '';
  const upcoming = events.filter((e) => e.dates.length && !e.past);
  return {
    upcoming: [...upcoming].sort((a, b) => key(a).localeCompare(key(b))),
    tba: events.filter((e) => !e.dates.length),
    past: events
      .filter((e) => e.past)
      .sort((a, b) => (b.last_day ?? '').localeCompare(a.last_day ?? '')),
  };
}

/** The managers' list: coming up, to be announced, drafts and past. */
export function managerGroups(events: SchoolEvent[]) {
  const shown = studentGroups(events.filter((e) => e.state !== 'draft'));
  return { ...shown, drafts: events.filter((e) => e.state === 'draft') };
}

/** Where to see the place on a map: the school's link, or a search for the address. */
export function mapLink(e: Pick<SchoolEvent, 'map_url' | 'address' | 'venue'>): string | null {
  if (e.map_url) return e.map_url;
  const place = [e.venue, e.address].filter(Boolean).join(', ');
  return e.address
    ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(place)}`
    : null;
}

/** Text with its web addresses as links, in pieces a template can show safely. */
export function linkify(text: string): { text: string; url?: string }[] {
  const parts: { text: string; url?: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ text: m[0], url: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
