import { SchoolEvent } from '../../core/models/event.model';
import { addDays } from '../dates.utils';
import { lastDayOf } from './event-dates.utils';

const esc = (v: string) => v.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n');
const compact = (iso: string) => iso.replace(/-/g, '');

/**
 * One event as an iCalendar file, for "Add to my calendar": each date still
 * on and not over by `today`, in the school's time zone (an end before the start is after midnight).
 */
export function eventIcs(e: SchoolEvent, timezone: string, host: string, today: string): string {
  const place = e.room?.name ?? [e.venue, e.address].filter(Boolean).join(', ');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Twist and Click//Event//EN'];
  for (const d of e.dates.filter((x) => !x.cancelled && lastDayOf(x) >= today)) {
    const last = d.ends_on ?? d.starts_on;
    lines.push('BEGIN:VEVENT', `UID:event-date-${d.id}@${host}`);
    if (d.starts_at) {
      const end = d.ends_at ?? d.starts_at;
      const endDay = d.ends_at && d.ends_at <= d.starts_at ? addDays(last, 1) : last;
      const time = (t: string) => t.replace(':', '') + '00';
      lines.push(`DTSTART;TZID=${timezone}:${compact(d.starts_on)}T${time(d.starts_at)}`);
      lines.push(`DTEND;TZID=${timezone}:${compact(endDay)}T${time(end)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compact(d.starts_on)}`);
      lines.push(`DTEND;VALUE=DATE:${compact(addDays(last, 1))}`);
    }
    lines.push(`SUMMARY:${esc(d.note ? `${e.name} · ${d.note}` : e.name)}`);
    if (place) lines.push(`LOCATION:${esc(place)}`);
    if (e.link) lines.push(`URL:${e.link.url}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
