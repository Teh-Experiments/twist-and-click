import { Holiday, StudentSession } from '../../../../core/school.model';
import { addDays, fromIsoDate, toIsoDate } from '../../../../shared/dates.utils';
import { EventOccurrence, onDay } from '../../../../shared/events/event-dates.utils';

/** How many days ahead the list shows, today included. */
export const UPCOMING_DAYS = 14;

export interface AgendaDay {
  date: string;
  holiday: string | null;
  sessions: StudentSession[];
  events: EventOccurrence[];
}

/** The first day of a date's month. */
export function firstOfMonth(iso: string): string {
  return iso.slice(0, 8) + '01';
}

/** The first day of the month `months` away from the given one. */
export function shiftMonth(month: string, months: number): string {
  const d = fromIsoDate(month);
  return toIsoDate(new Date(d.getFullYear(), d.getMonth() + months, 1, 12));
}

/** The days from one to another that have a class, an event or a holiday. */
export function agendaDays(
  sessions: StudentSession[],
  holidays: Holiday[],
  events: EventOccurrence[],
  from: string,
  to: string,
): AgendaDay[] {
  const days: AgendaDay[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = {
      date,
      holiday: holidays.find((h) => h.starts_on <= date && h.ends_on >= date)?.name ?? null,
      sessions: sessions.filter((s) => s.date === date),
      events: onDay(events, date),
    };
    if (day.holiday || day.sessions.length || day.events.length) days.push(day);
  }
  return days;
}
