/** Keeping students dancing: pauses, the drifting-away list, goals, challenges and the term card. */

import { ProgressSummary } from './progress.model';

/** Dates a student is away (an injury, a trip): their classes are not expected of them. */
export interface StudentPause {
  id: number;
  starts_on: string;
  /** Null while nobody knows when they come back. */
  ends_on: string | null;
  reason: string | null;
}

export type PauseInput = Omit<StudentPause, 'id'>;

/** Why a student may be drifting away, the strongest sign first. */
export type DriftReason =
  | { kind: 'missed_row'; count: number }
  | { kind: 'falling'; before: number; now: number }
  | { kind: 'not_renewed'; term: string }
  | { kind: 'not_back'; term: string };

export interface DriftingStudent {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  reasons: DriftReason[];
  /** Their last class or spot danced in the last eight weeks. */
  last_danced: string | null;
}

export interface DriftingList {
  data: DriftingStudent[];
  /** Students left out because a manager got in touch in the last 30 days. */
  reached_out: number;
}

export type ChallengeState = 'upcoming' | 'running' | 'ended';

/** A goal the whole school, or one class, reaches together. */
export interface Challenge {
  id: number;
  title: string;
  target: number;
  starts_on: string;
  ends_on: string;
  /** Null for the whole school. */
  class: { id: number; name: string } | null;
  total: number;
  /** How many students have danced in it. */
  people: number;
  /** The student's own part; null for managers. */
  mine: number | null;
  state: ChallengeState;
}

export interface ChallengeInput {
  title: string;
  target: number;
  starts_on: string;
  ends_on: string;
  dance_class_id: number | null;
}

/** A student's own goal for the term, with the number of their classes as a hint. */
export interface TermGoal {
  classes: number | null;
  planned: number;
  danced: number;
  reached: boolean;
}

/** A student's term on one card, to save or share as an image. */
export interface TermWrapUp {
  term: { id: number; name: string; starts_on: string; ends_on: string; finished: boolean };
  school: string;
  name: string;
  summary: ProgressSummary;
  top_style: { name: string; danced: number } | null;
  styles: number;
  longest_run: number;
  /** Catalogue badges by key; the school's own by name. */
  badges: { key: string | null; step: number; name: string | null }[];
  goal: { classes: number; reached: boolean } | null;
  /** Home shows it now (near the end of the term, or the month after). */
  offered: boolean;
}
