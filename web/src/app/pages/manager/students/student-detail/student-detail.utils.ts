import { Absence, Enrolment } from '../../../../core/school.model';

/** A student's classes in one term. */
export interface TermClasses {
  id: number;
  name: string;
  starts_on: string;
  ends_on: string;
  /** It ended before today: its place is the History tab. */
  past: boolean;
  /** It has not started yet. */
  upcoming: boolean;
  /** By weekday, then by time. */
  items: Enrolment[];
}

/** A student's enrolments grouped by term, the earliest term first. */
export function classesByTerm(enrolments: Enrolment[], today: string): TermClasses[] {
  const groups = new Map<number, TermClasses>();
  for (const e of enrolments) {
    const t = e.term!;
    const group = groups.get(t.id) ?? {
      id: t.id,
      name: t.name,
      starts_on: t.starts_on,
      ends_on: t.ends_on,
      past: t.ends_on < today,
      upcoming: t.starts_on > today,
      items: [],
    };
    group.items.push(e);
    groups.set(t.id, group);
  }
  return [...groups.values()]
    .map((g) => ({
      ...g,
      items: g.items.sort(
        (a, b) =>
          a.class!.weekday - b.class!.weekday ||
          a.class!.starts_at.localeCompare(b.class!.starts_at),
      ),
    }))
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on) || a.id - b.id);
}

/** A term that ended, with the notices the student gave in it. */
export interface PastTerm extends TermClasses {
  absences: Absence[];
  late: number;
}

/**
 * Splits what the page shows into now and before. Now: the terms running or
 * about to start, and the notices that are not of an earlier term of theirs.
 * Before: the terms that ended, the latest first, each with its notices.
 */
export function splitHistory(
  enrolments: Enrolment[],
  absences: Absence[],
  today: string,
): { now: TermClasses[]; nowAbsences: Absence[]; past: PastTerm[] } {
  const terms = classesByTerm(enrolments, today);
  const pastIds = new Set(terms.filter((t) => t.past).map((t) => t.id));
  return {
    now: terms.filter((t) => !t.past),
    nowAbsences: absences.filter((a) => !pastIds.has(a.session.term_id)),
    past: terms
      .filter((t) => t.past)
      .reverse()
      .map((t) => {
        const mine = absences.filter((a) => a.session.term_id === t.id);
        return { ...t, absences: mine, late: mine.filter((a) => a.late).length };
      }),
  };
}
