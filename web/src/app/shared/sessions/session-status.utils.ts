import { ClassSession, RoleTally, SessionCounts } from '../../core/school.model';
import { countKey, withoutRole } from '../labels.utils';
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
 * role, with students whose role nobody has said, or balanced. Classes without
 * partner roles have no balance, so they show nothing unless cancelled. With
 * today's date given, a class of today says so ("Today, leaders missing"),
 * apart from the enrolments of the class.
 */
export function sessionStatus(
  s: Pick<ClassSession, 'status' | 'cancel_reason' | 'class'>,
  counts?: Pick<SessionCounts, 'missing'> & {
    enrolled: RoleTally | number;
    coming?: RoleTally | number;
  },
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
  const unknown = typeof counts.enrolled === 'number' ? 0 : withoutRole(counts.enrolled);
  // Short of a role whichever way those of them who come would dance: that is said first.
  const { coming } = counts;
  const couldBe = typeof coming === 'object' ? withoutRole(coming) : unknown;
  if (unknown && (counts.missing?.count ?? 0) <= couldBe) {
    return {
      tone: 'warning',
      icon: 'iconoirWarningTriangle',
      key: countKey('dashboard.withoutRole', unknown),
      params: { n: unknown },
      hint: 'session.withoutRoleHint',
    };
  }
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

/** A class that is over has no balance to fix. */
export const FINISHED: SessionStatusInfo = {
  tone: 'muted',
  icon: 'iconoirCheckCircle',
  key: 'dashboard.finished',
};

/** Its time is over, whether it went ahead or not. */
export function hasEnded(s: { ends_at: string }, now: number): boolean {
  return Date.parse(s.ends_at) <= now;
}

/** Went ahead and is over. */
export function isFinished(s: { status: string; ends_at: string }, now: number): boolean {
  return s.status === 'scheduled' && hasEnded(s, now);
}

/** Goes ahead and has started: the moment to mark who didn't come, and to look back on it. */
export function hasStarted(s: { status: string; starts_at: string }, now: number): boolean {
  return s.status === 'scheduled' && new Date(s.starts_at).getTime() <= now;
}

export interface ComingFigures {
  /** Students, those covering open spots included, and never the visitors. */
  total: number;
  enrolled: number;
  spots: number;
  visitors: number;
}

/** How many are coming to a class, in words and in figures. */
export interface ComingInfo {
  key: string;
  /** The same once the class is over: how many came. */
  came: string;
  params: ComingFigures;
  /** More are coming than are enrolled, so "16 of 13" would make no sense: the total goes alone. */
  beyond: boolean;
}

/**
 * How many are coming, in words, students covering open spots included and
 * visitors apart, since they are not among the enrolled: "7 of 10 coming",
 * "8 of 10 coming (including 1 from open spots)", "7 of 10 coming, plus 1
 * visiting", or, when open spots bring more than are enrolled, "12 coming
 * (including 3 from open spots)". Every screen takes its figures from here,
 * so that they agree about a class.
 */
export function comingText(counts: {
  enrolled: { total: number } | number;
  coming: { total: number } | number;
  claimed: { total: number } | number;
  visitors: number;
}): ComingInfo {
  const n = (v: { total: number } | number) => (typeof v === 'number' ? v : v.total);
  const params = {
    total: n(counts.coming) - counts.visitors,
    enrolled: n(counts.enrolled),
    spots: n(counts.claimed),
    visitors: counts.visitors,
  };
  const beyond = params.total > params.enrolled;
  const extra = params.visitors
    ? params.spots
      ? 'Both'
      : 'Visitors'
    : params.spots
      ? 'Spots'
      : '';
  const base = beyond
    ? 'dashboard.comingBeyond'
    : extra
      ? 'dashboard.comingWith'
      : 'dashboard.coming';
  const came = params.visitors ? 'teacher.cameWithVisitors' : 'teacher.came';
  return {
    key: countKey(base + extra, params.total),
    came: countKey(came, params.total),
    params,
    beyond,
  };
}
