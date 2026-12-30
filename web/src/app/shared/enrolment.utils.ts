import { Enrolment } from '../core/school.model';
import { formatDate } from './dates.utils';

/** The dates of an enrolment, ready to show: empty when it covers the whole term. */
export interface EnrolmentSpan {
  /** Formatted first day, when it starts after the term does. */
  from: string | null;
  /** Formatted last day, when it ends before the term does. */
  until: string | null;
  /** It ended before `today`: the student is no longer in the class. */
  ended: boolean;
  /** It has no class left, also because its term is over: taking the student out deletes it. */
  over: boolean;
}

export function enrolmentSpan(
  e: Pick<Enrolment, 'starts_on' | 'ends_on' | 'term'>,
  lang: string,
  today: string,
): EnrolmentSpan {
  const short: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  return {
    from: e.starts_on ? formatDate(e.starts_on, lang, short) : null,
    until: e.ends_on ? formatDate(e.ends_on, lang, short) : null,
    ended: isEnded(e, today),
    over: isOver(e, today),
  };
}

/**
 * Did it end because the student changed role? They are still in the class,
 * with another enrolment for the dates since.
 */
export function changedRole(e: Enrolment, all: Enrolment[], today: string): boolean {
  return (
    isEnded(e, today) &&
    all.some(
      (o) =>
        o.user_id === e.user_id &&
        o.dance_class_id === e.dance_class_id &&
        o.term_id === e.term_id &&
        o.role !== e.role &&
        !isEnded(o, today),
    )
  );
}

/** Has the enrolment ended before this date (YYYY-MM-DD)? */
export function isEnded(e: Pick<Enrolment, 'ends_on'>, today: string): boolean {
  return e.ends_on !== null && e.ends_on < today;
}

/** Is there no class left in it: it ended before this date, or its term did? */
export function isOver(e: Pick<Enrolment, 'ends_on' | 'term'>, today: string): boolean {
  return isEnded(e, today) || (e.term !== undefined && e.term.ends_on < today);
}

/**
 * Shows a choice at once and saves it; puts back what there was when saving
 * fails, or answers false because the manager took it back. Resolves with
 * whether it stayed.
 */
export async function showAtOnce(
  show: () => void,
  putBack: () => void,
  save: () => Promise<unknown>,
): Promise<boolean> {
  show();
  try {
    const kept = (await save()) !== false;
    if (!kept) putBack();
    return kept;
  } catch (err) {
    putBack();
    throw err;
  }
}
