/** The guide from one term to the next. */
import type { ClassSummary, DanceRole } from './enrolments.model';
import type { Term } from './school-setup.model';

/** A term without its counts, as the change of term needs it. */
export type TermDates = Pick<Term, 'id' | 'name' | 'starts_on' | 'ends_on' | 'period'>;

/** The term that ends, the one after it (null until it exists) and who goes on. */
export interface TermChange {
  /** Null before the school's first term. */
  term: TermDates | null;
  next: TermDates | null;
  mail_configured: boolean;
  /** Those in the term until its end, by name. */
  students: RenewingStudent[];
}

/** A student of a term that ends. */
export interface RenewingStudent {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  /** What a manager marked; null: no answer yet. */
  going_on: boolean | null;
  /** In the next term already: not only with a place from a waiting list, unless no class of theirs is left. */
  enrolled: boolean;
  reminded_at: string | null;
  /**
   * Their classes in the term that ends. runs: the class is still taught;
   * enrolled: they are in it in the next term already;
   * added_later: they joined it after being enrolled in the next term, where
   * they are not in it.
   */
  classes: {
    class: ClassSummary;
    role: DanceRole | null;
    runs: boolean;
    enrolled: boolean;
    added_later: boolean;
  }[];
}

/** What is left of the change, for "Needs attention". */
export interface TermChangeLeft {
  term: string;
  ends_on: string;
  /** The next term's name; null until it exists. */
  next: string | null;
  unanswered: number;
  to_enrol: number;
}
