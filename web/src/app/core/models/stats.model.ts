/** Statistics: per term, per class and per student. */
import { DriftReason } from './engagement.model';
import type { ClassSummary, DanceRole } from './enrolments.model';
import type { BundleOffer, PriceOption, PriceUnit } from './school-setup.model';

export interface AbsenceTally {
  sessions: number;
  expected: number;
  absences: number;
  in_time: number;
  late: number;
  /** Share of expected attendances that happened, 0 to 1; null when nothing was expected. */
  attendance: number | null;
}

export interface ClassStats extends AbsenceTally {
  class: ClassSummary;
  enrolled: number;
  claimed: number;
  balance: { avg_leaders: number; avg_followers: number; unbalanced_sessions: number } | null;
  spots_offered: number;
}

export interface WeekAttendance {
  /** Monday of the week, YYYY-MM-DD */
  week: string;
  sessions: number;
  expected: number;
  absences: number;
  attendance: number | null;
  /** Open spots taken that week. */
  spots: number;
}

export interface TermStats {
  term: { id: number; name: string };
  sessions_held: number;
  totals: Omit<AbsenceTally, 'sessions'>;
  spots: { offered: number; taken: number };
  classes: ClassStats[];
  /** Every student expected at a class held or who took an open spot, most absences first. */
  students: StudentAttendance[];
  weeks: WeekAttendance[];
  enrolments: {
    terms: { id: number; name: string }[];
    rows: {
      class: ClassSummary;
      /** Students enrolled, by term id. */
      counts: Record<string, number>;
      /** In the term being looked at, by role; null for classes without partner roles. */
      roles: Record<DanceRole, number> | null;
    }[];
  };
}

/** A student's attendance over the classes held: dates expected, absences and the share they came. */
export interface StudentAttendance {
  user_id: number;
  name: string;
  /** Their data was deleted: they have no page. */
  deleted?: boolean;
  sessions: number;
  absences: number;
  in_time: number;
  late: number;
  /** Open spots of other classes taken in sessions held (given back ones don't count). */
  spots_taken: number;
  /** Null when they weren't expected at any class held (they only took spots). */
  attendance: number | null;
}

/** One session held of a class, in the class's statistics. */
export interface ClassSessionStats {
  id: number;
  date: string;
  start: string;
  expected: number;
  coming: number;
  absences: number;
  in_time: number;
  late: number;
  /** Coming per role; null for classes not danced in pairs. */
  leaders: number | null;
  followers: number | null;
  both: number | null;
  spots_offered: number;
  spots_taken: number;
  /** People without an account who came to this date only; included in coming. */
  visitors: number;
  missing: { role: 'leader' | 'follower'; count: number } | null;
}

/** A student enrolled in the class in the term, with their own attendance. */
export interface ClassStudentStats {
  user_id: number;
  name: string;
  /** Their data was deleted: they have no page. */
  deleted?: boolean;
  active: boolean;
  role: DanceRole | null;
  /** Set when they joined after the term began. */
  joined_on: string | null;
  /** Set when they left before the term ended. */
  left_on: string | null;
  sessions: number;
  absences: number;
  in_time: number;
  late: number;
  attendance: number | null;
}

/** Statistics of one weekly class in one term. */
export interface ClassStatsDetail {
  term: { id: number; name: string };
  class: ClassSummary;
  partnered: boolean;
  enrolled: number;
  sessions_planned: number;
  sessions_cancelled: number;
  totals: AbsenceTally & {
    spots_offered: number;
    spots_taken: number;
    unbalanced: number;
  };
  sessions: ClassSessionStats[];
  students: ClassStudentStats[];
  /** Students from other classes who covered open spots here. */
  coverers: {
    user_id: number;
    name: string;
    deleted?: boolean;
    taken: number;
    leader: number;
    follower: number;
  }[];
}

/** One student's statistics, in a term or (term null) in every term. */
export interface StudentStats {
  term: { id: number; name: string } | null;
  student: { id: number; name: string; active: boolean };
  totals: Omit<AbsenceTally, 'expected'> & { spots_taken: number };
  /** One row per class they were in, with the role of the latest enrolment. */
  classes: (Omit<AbsenceTally, 'expected'> & {
    class: ClassSummary;
    role: DanceRole | null;
    terms: string[];
  })[];
  /** Their attendance and the open spots they took, week by week. */
  weeks: (Omit<AbsenceTally, 'expected'> & { week: string; spots: number })[];
  /** Open spots covered in classes already held, latest first. */
  spots: {
    id: number;
    session_id: number;
    date: string;
    start: string;
    class: ClassSummary;
    role: 'leader' | 'follower';
  }[];
  /** The school's limit per term and how many they used; null without a limit or a term. */
  absence_limit: { max: number; used: number; term_id: number; term: string } | null;
}

/** Income of one month or one class: confirmed by enrolments, and expected from who has not renewed yet. */
export interface IncomeFigures {
  enrolled: number;
  projected: number;
  /** Students who owe something in it. */
  students: number;
}

/** Statistics > Income: what the school can expect in a year (the app takes no payments). */
export interface IncomeStats {
  currency: string;
  year: number;
  /** Years that can be picked: those any term touches, and this one. */
  years: number[];
  /** All twelve months, YYYY-MM, with their income per discipline (those with any). */
  months: (IncomeFigures & {
    month: string;
    /** Of the students, those enrolled already. */
    confirmed: number;
    disciplines: { id: number; enrolled: number; projected: number }[];
  })[];
  /** The whole year (summed before rounding). */
  totals: IncomeFigures;
  terms: {
    term: {
      id: number;
      name: string;
      starts_on: string;
      ends_on: string;
      /** The default option, and all it offers. */
      price_unit: PriceUnit;
      prices: PriceOption[];
      bundles?: BundleOffer[];
    };
    /** Students enrolled in it, each once however many classes they go to. */
    students: number;
    /** Their places in classes: three for a student in three classes. */
    enrolments: number;
    /** Before it starts: enrolments of the term before whose student has not renewed yet. */
    to_renew: number;
    /** Enrolments in a term with no price. */
    unpriced: number;
    /** Students paying each option. */
    plans: { price_unit: PriceUnit; students: number }[];
    /** Students paying each bundle at some point of the term. */
    bundles?: { name: string; students: number }[];
    /** Couples who pay the price for two at some point of the term. */
    couples?: number;
    /**
     * Who comes to a single class this year and what that brings (within its
     * confirmed income). Those without a price are left out: how many, and the first date with one.
     */
    visitors?: {
      count: number;
      income: number;
      unpriced: number;
      unpriced_session_id: number | null;
    };
    /** Its income in this year, confirmed and expected. */
    enrolled: number;
    projected: number;
  }[];
  /** Most income first. */
  classes: (IncomeFigures & { class: ClassSummary; visitors?: number })[];
  /** Every discipline, by id (so each keeps its colour), with its year. */
  disciplines: (IncomeFigures & { id: number; name: string; colour?: string | null })[];
}

/** A student among those who bring in the most: what they should pay in a year or a term. */
export interface TopStudent {
  user_id: number;
  name: string;
  /** Not any more a student of the school when false. */
  active: boolean;
  enrolled: number;
  projected: number;
  /** Their places in classes, term by term. */
  enrolments: number;
  /** Of their classes held in that time; null before any. */
  attendance: number | null;
  /** The strongest sign that they may be about to leave, today. */
  drifting: DriftReason | null;
}

/** The ten students who bring in the most. */
export interface TopStudents {
  currency: string;
  data: TopStudent[];
  /** How many more bring in as much as the last one. */
  tied: number;
}
