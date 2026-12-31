/** Absence notices and recoveries. */
import type { ClassSession, Holiday } from './school-setup.model';
import type { DanceRole } from './enrolments.model';

/** A notice as shown on a session: in time or late. */
export interface AbsenceNotice {
  id: number;
  late: boolean;
  by_manager?: boolean;
  /** Marked by the school after the class started: the student didn't come and gave no notice. */
  no_show?: boolean;
  /** Recorded by the teacher looking at it, who can take it back before the class. */
  mine?: boolean;
  /** Why the student can't take it back themselves; null when they can. */
  kept_because?: KeptBecause | null;
}

/** The school recorded the notice, its deadline has passed, or the recovery it gave has been used. */
export type KeptBecause = 'school' | 'deadline' | 'recovery';

export interface StudentSession extends ClassSession {
  my_role: DanceRole | null;
  /** ISO time after which a notice is late. */
  deadline: string;
  can_report: boolean;
  can_withdraw: boolean;
  /** The student has used every absence the school allows in this session's term. */
  limit_reached: boolean;
  /** They used a recovery before earning it: the next notice in time pays for it and stays. */
  recovery_owed: boolean;
  /** On a pause the school set (an injury, a trip): not expected, nothing to report. */
  paused: boolean;
  absence: AbsenceNotice | null;
  /** Set when this is another class's session where the student took an open spot. */
  my_spot: { id: number; role: 'leader' | 'follower' } | null;
  /** Their partner in this class; `coming` is null once it has started. */
  partner: { name: string; coming: boolean | null } | null;
}

/** A student's dates between two days, with the school's holidays. */
export interface StudentCalendar {
  data: StudentSession[];
  holidays: Holiday[];
  timezone: string;
  notice_hours: number;
  absence_limit: { max: number; used: Record<string, number> } | null;
}

/** A notice with its session, for absence lists. */
export interface Absence extends AbsenceNotice {
  user_id: number;
  session: ClassSession;
  /** ISO time after which a notice is late, and stays. */
  deadline: string;
  can_withdraw: boolean;
  /** They were on a pause that day: the notice counts for nothing. */
  paused?: boolean;
}

/** A recovery used (the student came to another class), recorded by a manager. */
export interface RecoveryUse {
  id: number;
  used_on: string;
  note: string | null;
}

/** A recovery the student can still use, from a class they missed. */
export interface AvailableRecovery {
  absence_id: number;
  /** Date of the missed class. */
  date: string;
  /** Discipline and level of the missed class. */
  class: string;
  /** Last day it can be used; null when recoveries never expire. */
  expires_on: string | null;
  /** Less than two days left to use it. */
  expires_soon: boolean;
}

/** A recovery that went because the school cancelled the class: nobody missed it. */
export interface CancelledRecovery {
  absence_id: number;
  date: string;
  class: string;
  /** The holiday's name, when one cancelled it. */
  holiday: string | null;
}

/** Recoveries: earned with notices in time, minus those used and those lost. */
export interface RecoverySummary {
  /** What is still available. */
  recoveries: number;
  recoveries_earned: number;
  recoveries_used: number;
  /** Lost because they were not used in time. */
  recoveries_expired: number;
  /** Days after the missed class a recovery lasts; null when they never expire. */
  recovery_days: number | null;
  /** The available ones, the first to expire first. */
  available_recoveries: AvailableRecovery[];
  /** Those the school's cancelled classes took away, of the last weeks and to come. */
  cancelled_recoveries: CancelledRecovery[];
  recovery_uses: RecoveryUse[];
}

/** The school's absence limit for the current term, when it has one. */
export interface AbsenceLimit {
  max: number;
  used: number;
  term_id: number;
  term: string;
}

export interface AbsenceList extends RecoverySummary {
  data: Absence[];
  notice_hours?: number;
  absence_limit?: AbsenceLimit | null;
}

/** What is sent to mark a recovery as used. */
export interface RecoveryInput {
  used_on: string;
  note?: string | null;
}
