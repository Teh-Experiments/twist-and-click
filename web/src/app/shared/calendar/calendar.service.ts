import { Injectable } from '@angular/core';
import { CalendarSession, DanceClass, Term } from '../../core/school.model';
import { addDays, formatDate, fromIsoDate } from '../dates.utils';

export interface CalendarDay {
  date: string;
  /** ISO weekday, 1 = Monday. */
  weekday: number;
  weekdayLabel: string;
  day: string;
  label: string;
  holiday: string | null;
  sessions: CalendarSession[];
  /** True when a term covers the day, so its classes have dates. */
  inTerm: boolean;
  /** On days no term covers: the active weekly classes, which have no date yet. */
  planned: DanceClass[];
}

/** What the week also needs besides its sessions: the weekly classes, the terms and the room shown. */
export interface CalendarPlan {
  classes: DanceClass[];
  terms: Term[];
  /** Only this room; null for all rooms. */
  room: number | null;
}

/** The class with the times and room it has on a date; null before it starts. */
function classOn(c: DanceClass, date: string): DanceClass | null {
  if (c.starts_on && c.starts_on > date) return null;
  const change = c.schedule_change;
  if (!change || change.from_date > date) return c;
  const { weekday, starts_at, duration_minutes, room } = change;
  return {
    ...c,
    weekday,
    starts_at,
    duration_minutes,
    room_id: room.id,
    room: { ...c.room, ...room },
  };
}

/**
 * Lays the dated sessions out as the seven days of a week. On a day that no
 * term covers, the active weekly classes stand in for the dates they do not
 * have yet, so the timetable can be set up before the term exists.
 */
@Injectable({ providedIn: 'root' })
export class CalendarService {
  week(
    weekStart: string,
    sessions: CalendarSession[],
    lang: string,
    plan: CalendarPlan = { classes: [], terms: [], room: null },
  ): CalendarDay[] {
    const inRoom = (roomId: number) => plan.room === null || roomId === plan.room;
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(weekStart, i);
      const daySessions = sessions.filter((s) => s.date === date && inRoom(s.class.room.id));
      const inTerm = plan.terms.some((t) => t.starts_on <= date && date <= t.ends_on);
      return {
        date,
        weekday: i + 1,
        weekdayLabel: formatDate(date, lang, { weekday: 'short' }).replace('.', ''),
        day: String(fromIsoDate(date).getDate()),
        label: formatDate(date, lang, { weekday: 'long', day: 'numeric', month: 'long' }),
        holiday: sessions.find((s) => s.date === date && s.holiday)?.holiday?.name ?? null,
        sessions: daySessions,
        inTerm,
        planned: inTerm
          ? []
          : plan.classes
              .map((c) => classOn(c, date))
              .filter((c) => c !== null)
              .filter((c) => c.active && c.weekday === i + 1 && inRoom(c.room_id))
              .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
      };
    });
  }
}
