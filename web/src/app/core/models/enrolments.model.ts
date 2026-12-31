/** Roles, weekly class summaries, enrolments and students. */
import type { StudentPause } from './engagement.model';
import type { EnrolmentPartner } from './partners.model';
import type { PriceUnit } from './school-setup.model';

export type DanceRole = 'leader' | 'follower' | 'both';

/** A teacher account as other records show it: no contact details. */
export interface TeacherRef {
  id: number;
  name: string;
}

/** Short description of a weekly class embedded in other responses. */
export interface ClassSummary {
  id: number;
  weekday: number;
  starts_at: string;
  duration_minutes: number;
  /** Who teaches it, ready to show: the teacher accounts' names, or an old free-text name. */
  teacher_name: string | null;
  teachers: TeacherRef[];
  active: boolean;
  open_spots_blocked: boolean;
  /** colour: the one the school chose (#rrggbb), or null for the automatic one. */
  discipline: { id: number; name: string; partnered: boolean; colour: string | null };
  level: { id: number; name: string; position: number };
  room: { id: number; name: string };
}

export interface Enrolment {
  id: number;
  user_id: number;
  dance_class_id: number;
  term_id: number;
  role: DanceRole | null;
  /** First day in the class (YYYY-MM-DD); null: from the start of the term. */
  starts_on: string | null;
  /** Last day in the class; null: until the end of the term. */
  ends_on: string | null;
  /** The term's price option the student pays: theirs, or the default one; null when the term has no price. */
  price_unit: PriceUnit | null;
  /** A bundle of the term is charged instead of what the class costs alone (on the student's page only). */
  bundled?: boolean;
  /** Who they dance with in this class; null when enrolled alone. */
  partner: EnrolmentPartner | null;
  student?: { id: number; name: string; email: string; active: boolean };
  term?: { id: number; name: string; starts_on: string; ends_on: string };
  class?: ClassSummary;
}

/** Which class a student moves to. */
export interface EnrolmentMove {
  dance_class_id: number;
  /** Null in a class without roles. */
  role: DanceRole | null;
  /** Also in the later terms where they are in the old class. */
  later_terms: boolean;
  /** Email them their new class. */
  notify: boolean;
}

/** The emails a change sent: how many, and whether the school can send any. */
export interface SentEmails {
  sent: number;
  mail_configured: boolean;
}

export interface Student {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  locale: string | null;
  active: boolean;
  invitation_pending: boolean;
  /** No invitation has been sent, so they have no password and cannot log in. */
  never_invited: boolean;
  invited_at: string | null;
  enrolments_count?: number;
  /** Absence notices in the list's term (students list only). */
  absences_count?: number;
  /** The disciplines of their classes in the list's term (students list only). */
  discipline_ids?: number[];
  /** The discipline and level of each of their classes in the list's term, easiest first (students list only). */
  class_levels?: { discipline_id: number; name: string }[];
  /** The disciplines they took until the end of the term before the list's (students list only). */
  previous_discipline_ids?: number[];
  /** Their latest role in each discipline they have danced with a role (students list only). */
  roles?: { discipline_id: number; role: DanceRole }[];
  enrolments?: Enrolment[];
  /** Injuries and long trips (student page only). */
  pauses?: StudentPause[];
  /** Logs in with a code from an app too; a manager can turn it off for them. */
  two_factor: boolean;
  /** When a manager last got in touch about drifting away. */
  reached_out_at: string | null;
}

/**
 * The students list: its rows, the school's current term, the term the
 * figures are for and the term before it.
 */
export interface StudentList {
  data: Student[];
  current_term: { id: number; name: string } | null;
  term: { id: number; name: string } | null;
  previous_term: { id: number; name: string } | null;
}

export interface RoleCounts {
  leader: number;
  follower: number;
  both: number;
  total: number;
}

export type ClassWithCounts = ClassSummary & {
  counts: RoleCounts;
  /** The students it takes in the term: its own number, or else its room's capacity; null for any number. */
  capacity: number | null;
  /** Pairs of students linked as partners. */
  couples: number;
  /** Students waiting for a place in it. */
  waiting: number;
  /** Students of the term before who are expected to go on and are not enrolled yet: their places are not free. */
  expected: number;
};

/** An enrolment the rules refuse to copy into another term, such as two classes at the same time. */
export interface SkippedEnrolment {
  name: string;
  class: string;
  /** Ready to show, in the language of whoever asked. */
  reason: string;
}

/** What copying enrolments into another term did. */
export interface RenewalResult {
  created: number;
  skipped: SkippedEnrolment[];
}

/** The students with enrolments to copy from one term into another. */
export interface RenewalPreview {
  /** Nobody is in the new term yet. */
  term_empty: boolean;
  students: RenewalStudent[];
}

export interface RenewalStudent {
  id: number;
  name: string;
  /** Already in some class of the new term. */
  renewed: boolean;
  /** What would be copied. */
  classes: { class: ClassSummary; role: DanceRole | null }[];
}
