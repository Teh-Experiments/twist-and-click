import { ClassSession, SessionCounts } from '../../core/school.model';
import { countKey } from '../labels.utils';
import { StatusTone } from '../ui/status-badge/status-badge.component';

export interface SessionStatusInfo {
  tone: StatusTone;
  icon: string;
  /** Translation key and its parameters. */
  key: string;
  params?: Record<string, unknown>;
  /** A longer explanation for a tooltip, with the same parameters. */
  hint?: string;
}

/**
 * The one status a session shows on cards and in lists: cancelled, short of a
 * role, or balanced. Classes without partner roles have no balance, so they
 * show nothing unless cancelled. With today's date given, a class of today
 * says so ("Today, leaders missing"), apart from the enrolments of the class.
 */
export function sessionStatus(
  s: Pick<ClassSession, 'status' | 'cancel_reason' | 'class'>,
  counts?: Pick<SessionCounts, 'missing'> & { enrolled: { total: number } | number },
  today = false,
): SessionStatusInfo | null {
  if (s.status === 'cancelled') {
    return s.cancel_reason === 'holiday'
      ? { tone: 'muted', icon: 'iconoirSeaAndSun', key: 'calendar.cancelledHoliday' }
      : { tone: 'danger', icon: 'iconoirProhibition', key: 'calendar.cancelled' };
  }
  if (!counts || !s.class.discipline.partnered) return null;
  const enrolled = typeof counts.enrolled === 'number' ? counts.enrolled : counts.enrolled.total;
  if (!enrolled) return null;
  if (counts.missing) {
    const leader = counts.missing.role === 'leader';
    return {
      tone: 'danger',
      icon: 'iconoirWarningTriangle',
      key: today
        ? leader
          ? 'dashboard.missingLeaderToday'
          : 'dashboard.missingFollowerToday'
        : leader
          ? 'dashboard.missingLeader'
          : 'dashboard.missingFollower',
      params: { n: counts.missing.count },
      hint: countKey('session.missingHint.' + counts.missing.role, counts.missing.count),
    };
  }
  return {
    tone: 'success',
    icon: 'iconoirCheckCircle',
    key: 'dashboard.balanced',
    hint: 'session.balancedHint',
  };
}

/** Goes ahead and has started: the moment to mark who didn't come, and to look back on it. */
export function hasStarted(s: { status: string; starts_at: string }, now: number): boolean {
  return s.status === 'scheduled' && new Date(s.starts_at).getTime() <= now;
}

/**
 * How many are coming, in words: "7 of 10 are coming", and with students
 * covering open spots "8 are coming (7 of 10, plus 1 in an open spot)", so
 * every screen gives the same figures for a class.
 */
export function comingText(counts: {
  enrolled: { total: number } | number;
  coming: { total: number } | number;
  claimed: { total: number } | number;
}): { key: string; params: { total: number; coming: number; enrolled: number; spots: number } } {
  const n = (v: { total: number } | number) => (typeof v === 'number' ? v : v.total);
  const total = n(counts.coming);
  const spots = n(counts.claimed);
  return {
    key: spots ? countKey('dashboard.comingWithSpots', total) : countKey('dashboard.coming', total),
    params: { total, coming: total - spots, enrolled: n(counts.enrolled), spots },
  };
}

/** Students from the class itself who are coming, leaving out those covering open spots. */
export function comingFromClass(counts: SessionCounts): number {
  return counts.coming.total - counts.claimed.total;
}
