/** Waiting for a place in a full class, as students and managers see it. */
import type { ClassSummary, DanceRole, Enrolment, SentEmails } from './enrolments.model';

/** A list the logged-in student is on. */
export interface MyWaitlistEntry {
  id: number;
  class: ClassSummary;
  role: DanceRole | null;
  /** When they joined it. */
  since: string;
}

/** A class they can wait for: full, or full for some roles. */
export interface FullClass {
  class: ClassSummary;
  /** The roles with no place left; none in a class without roles. */
  roles: DanceRole[];
  /** The one they last had in its discipline, if they can wait in it. */
  role: DanceRole | null;
}

export interface MyWaitlists {
  data: MyWaitlistEntry[];
  /** Off when only the school puts students on the lists: then there are no classes to choose. */
  can_join: boolean;
  full: FullClass[];
}

/** A student on the list of a class, for managers. */
export interface WaitlistEntry {
  id: number;
  student: { id: number; name: string };
  role: DanceRole | null;
  since: string;
  /** A manager put them on it, not themselves. */
  by_school: boolean;
  /** The terms, of the list's, where they are in the class already. */
  in_terms: number[];
}

/** The places of a class in one term; those of the next one count whoever is expected to go on. */
export interface TermPlaces {
  id: number;
  name: string;
  capacity: number | null;
  taken: number;
  /** Of those taken, by people who are expected to go on and are not enrolled yet. */
  expected: number;
  /** Null in a room without a capacity. */
  free: number | null;
  /** The roles with no place left: each has half of them. */
  full_for: DanceRole[];
}

/** The waiting list of one class: whoever came first at the top. */
export interface ClassWaitlist {
  data: WaitlistEntry[];
  terms: TermPlaces[];
}

/** What giving a place answers: the enrolment, and the news sent if the student is told. */
export interface PlaceGiven {
  data: Enrolment;
  emails: SentEmails | null;
}

/** A class with a place for someone who waits, for "Needs attention". */
export interface WaitlistPlace {
  class_id: number;
  class: string;
  weekday: number;
  starts_at: string;
  term: { id: number; name: string };
  free: number;
  waiting: number;
}
