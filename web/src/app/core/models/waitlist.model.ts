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

/** A full class they can wait for, with the role they last had in its discipline. */
export interface FullClass {
  class: ClassSummary;
  role: DanceRole | null;
}

export interface MyWaitlists {
  data: MyWaitlistEntry[];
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
}

/** The places of a class in one term; those of the next one count whoever is expected to go on. */
export interface TermPlaces {
  id: number;
  name: string;
  capacity: number | null;
  taken: number;
  /** Null in a room without a capacity. */
  free: number | null;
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
