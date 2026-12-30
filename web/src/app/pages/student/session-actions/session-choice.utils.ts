import { StudentSession } from '../../../core/school.model';
import { hasStarted } from '../../../shared/sessions/session-status.utils';

/**
 * What a student can do about one date of a class: give an open spot back,
 * withdraw a notice or be told why it is kept, give notice, or be told that
 * the school allows no more. Null when there is nothing to do or say.
 */
export type SessionChoice = 'release' | 'withdraw' | 'kept' | 'report' | 'limit' | null;

export function choiceFor(s: StudentSession, now: number): SessionChoice {
  if (s.status === 'cancelled' || s.paused || hasStarted(s, now)) return null;
  if (s.my_spot) return 'release';
  // The deadline may have passed since the page was loaded.
  if (s.absence) return s.can_withdraw && inTime(s, now) ? 'withdraw' : 'kept';
  if (s.can_report) return 'report';
  return s.limit_reached ? 'limit' : null;
}

/** Why a notice can't be withdrawn: what the API said, or the deadline that passed since. */
export function keptBecause(s: StudentSession): string {
  return 'absences.kept.' + (s.absence?.kept_because ?? 'deadline');
}

/** Fewer than two days are left to give notice in time, or none. */
export function deadlineSoon(s: Pick<StudentSession, 'deadline'>, now: number): boolean {
  return Date.parse(s.deadline) - now < 48 * 3600 * 1000;
}

/** Before the deadline: a notice given now gives a recovery, and can be taken back. */
export function inTime(s: Pick<StudentSession, 'deadline'>, now: number): boolean {
  return Date.parse(s.deadline) > now;
}
