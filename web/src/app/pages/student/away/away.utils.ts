import { StudentSession } from '../../../core/school.model';
import { choiceFor, inTime } from '../session-actions/session-choice.utils';

/** The longest time away asked for at once, in days (the API's limit for a list of dates). */
export const MAX_DAYS = 62;

/** From this many days on, a pause set by the school may fit better. */
export const LONG_DAYS = 21;

/**
 * What a student can do about one of their dates while they are away: give
 * notice, or why not: already done, a spot they took (given back on its own
 * page), or no absences left this term.
 */
export type AwayState = 'open' | 'told' | 'spot' | 'limit';

export interface AwayDate {
  session: StudentSession;
  state: AwayState;
  /** The notice would be in time, so the class can be recovered. */
  inTime: boolean;
}

/** Their absences in each term and how many the school allows, as the API sends them. */
export type AbsenceUse = { max: number; used: Record<string, number> } | null;

/** The dates that matter while away: those held, that have not started and are not on a pause. */
export function awayDates(sessions: StudentSession[], now: number): AwayDate[] {
  return sessions
    .filter((s) => s.status === 'scheduled' && !s.paused && Date.parse(s.starts_at) > now)
    .map((session) => ({
      session,
      state: stateOf(session, now),
      inTime: inTime(session, now),
    }));
}

/** They have classes, but the school has them on a pause: there is nothing to tell either. */
export function onPause(sessions: StudentSession[], now: number): boolean {
  return sessions.some(
    (s) => s.paused && s.status === 'scheduled' && Date.parse(s.starts_at) > now,
  );
}

function stateOf(s: StudentSession, now: number): AwayState {
  switch (choiceFor(s, now)) {
    case 'release':
      return 'spot';
    case 'withdraw':
    case 'kept':
      return 'told';
    case 'report':
      return 'open';
    default:
      return 'limit';
  }
}

/** The dates ticked at first: every one that is open, up to what is left of each term's limit. */
export function firstPicks(dates: AwayDate[], use: AbsenceUse): Set<number> {
  const picked = new Set<number>();
  for (const { session, state } of dates)
    if (state === 'open' && !overLimit(dates, new Set([...picked, session.id]), use))
      picked.add(session.id);
  return picked;
}

/** Whether these picks go over what the school allows in some term. */
export function overLimit(
  dates: AwayDate[],
  picked: ReadonlySet<number>,
  use: AbsenceUse,
): boolean {
  if (!use) return false;
  const count = new Map<number, number>();
  for (const { session } of dates)
    if (picked.has(session.id)) count.set(session.term_id, (count.get(session.term_id) ?? 0) + 1);
  return [...count].some(([term, n]) => (use.used[term] ?? 0) + n > use.max);
}

/** The partners who will be told, each named once. */
export function partnersTold(dates: AwayDate[], picked: ReadonlySet<number>): string[] {
  const names = dates
    .filter((d) => picked.has(d.session.id) && d.session.partner?.coming)
    .map((d) => d.session.partner!.name);
  return [...new Set(names)];
}
