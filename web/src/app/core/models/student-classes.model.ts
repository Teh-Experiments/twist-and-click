/** A student's "My classes", as the API sends it (GET student/classes/...). */
import type { StudentSession } from './absences.model';
import type { ClassSummary, Enrolment } from './enrolments.model';
import type { ActivityOutcome } from './progress.model';
import type { ScheduleChange } from './school-setup.model';

/** How a date went, or: cancelled, still ahead, or away (on a pause, or told the school they can't come). */
export type ClassDateState = ActivityOutcome | 'cancelled' | 'ahead' | 'away';

export interface ClassTally {
  held: number;
  danced: number;
  /** Between 0 and 1; null when none was held. */
  attendance: number | null;
  minutes: number;
}

/** A class in one term. */
export interface MyClassStats extends ClassTally {
  /** Missed with notice in time. */
  notices: number;
  /** Missed with a late notice or none. */
  late: number;
  /** Dates still to come. */
  left: number;
}

export interface MyClass {
  enrolment: Enrolment;
  /** Its day, time or room from a date to come. */
  change: ScheduleChange | null;
  next: StudentSession | null;
  stats: MyClassStats;
  dates: { id: number; date: string; state: ClassDateState }[];
}

/** A class in a term that is over for them, whether or not they still take it. */
export interface PastClass extends ClassTally {
  class: ClassSummary;
  term: { id: number; name: string };
  from: string;
  until: string;
}

/** The school's limit of absences, with those used in each term (by its id). */
interface ClassRules {
  absence_limit: { max: number; used: Record<string, number> } | null;
  timezone: string;
}

export interface MyClasses extends ClassRules {
  current: MyClass[];
  /** The latest term first. */
  past: PastClass[];
}

export interface MyClassDate extends StudentSession {
  /** Null until it is held, when cancelled and on a pause. */
  outcome: ActivityOutcome | null;
}

export interface MyClassTerm extends ClassTally {
  id: number;
  name: string;
  /** Classes of theirs have gone by, though none may count: all on a pause, or cancelled. */
  begun: boolean;
}

/** One class in one term, date by date, with every term they took it. */
export interface MyClassDetail extends ClassRules {
  enrolment: Enrolment;
  change: ScheduleChange | null;
  stats: MyClassStats;
  sessions: MyClassDate[];
  /** The latest first. */
  terms: MyClassTerm[];
  all_time: ClassTally & { since: string | null };
}
