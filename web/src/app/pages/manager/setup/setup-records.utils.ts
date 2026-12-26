import { Holiday, Term } from '../../../core/school.model';
import { addDays, fromIsoDate } from '../../../shared/dates.utils';

/** Where a term or a holiday stands against today. */
export type DateStatus = 'current' | 'upcoming' | 'past';

const DAY = 86_400_000;

/** Whole days from one plain date to another (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / DAY);
}

export function dateStatus(r: { starts_on: string; ends_on: string }, today: string): DateStatus {
  if (r.ends_on < today) return 'past';
  return r.starts_on > today ? 'upcoming' : 'current';
}

/** Days a span covers, both ends included. */
export function spanDays(r: { starts_on: string; ends_on: string }): number {
  return daysBetween(r.starts_on, r.ends_on) + 1;
}

/** "1 Oct – 31 Dec 2026", or one date when it starts and ends the same day. */
export function formatSpan(r: { starts_on: string; ends_on: string }, lang: string): string {
  const fmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' });
  return r.starts_on === r.ends_on
    ? fmt.format(fromIsoDate(r.starts_on))
    : fmt.formatRange(fromIsoDate(r.starts_on), fromIsoDate(r.ends_on));
}

/** How far a running term is: its week number, how many weeks it has and the days left. */
export interface TermProgress {
  week: number;
  weeks: number;
  daysGone: number;
  days: number;
  daysLeft: number;
}

export function termWeeks(t: Term): number {
  return Math.ceil(spanDays(t) / 7);
}

export function termProgress(t: Term, today: string): TermProgress {
  const daysGone = daysBetween(t.starts_on, today) + 1;
  return {
    week: Math.floor((daysGone - 1) / 7) + 1,
    weeks: termWeeks(t),
    daysGone,
    days: spanDays(t),
    daysLeft: daysBetween(today, t.ends_on),
  };
}

/** Running first, then the next to start, then past ones, latest first. */
export function sortByStatus<T extends { starts_on: string; ends_on: string }>(
  rows: T[],
  today: string,
): T[] {
  const order: Record<DateStatus, number> = { current: 0, upcoming: 1, past: 2 };
  return [...rows].sort((a, b) => {
    const sa = dateStatus(a, today);
    const sb = dateStatus(b, today);
    if (sa !== sb) return order[sa] - order[sb];
    return sa === 'past'
      ? b.starts_on.localeCompare(a.starts_on)
      : a.starts_on.localeCompare(b.starts_on);
  });
}

/**
 * Stretches of days between two terms that no term covers, from today on:
 * on those days the weekly classes have no dates.
 */
export function termGaps(terms: Term[], today: string): { starts_on: string; ends_on: string }[] {
  const sorted = [...terms].sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  const gaps: { starts_on: string; ends_on: string }[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const from = addDays(sorted[i - 1].ends_on, 1);
    const to = addDays(sorted[i].starts_on, -1);
    if (from <= to && to >= today)
      gaps.push({ starts_on: from < today ? today : from, ends_on: to });
  }
  return gaps;
}

/** The term a holiday falls in (by its first day), if any. */
export function termOf(h: Holiday, terms: Term[]): Term | undefined {
  return terms.find((t) => t.starts_on <= h.starts_on && h.starts_on <= t.ends_on);
}

/** "7 h 30 min" from minutes. */
export function hoursLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ') || '0 h';
}
