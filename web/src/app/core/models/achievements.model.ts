import { Tone } from '../../shared/ui/tone.utils';

export type BadgeFamily =
  'showing_up' | 'steady' | 'team_player' | 'exploring' | 'growing' | 'loyalty';

/** Earned in steps (10, 25, 50...), again and again (each term), or once. */
export type BadgeKind = 'steps' | 'repeat' | 'once';

export interface EarnedStep {
  /** The number reached; for a badge earned again and again, which time it was. */
  step: number;
  earned_on: string;
}

/** One badge of the app's catalogue, as it stands for a student. */
export interface BadgeState {
  key: string;
  family: BadgeFamily;
  kind: BadgeKind;
  steps: number[];
  /** Hidden until earned. */
  surprise: boolean;
  earned: EarnedStep[];
  /** Where they are on the way to the next step, for badges in steps. */
  progress: { value: number; target: number } | null;
}

/** One of the school's own badges, handed to the student. */
export interface SchoolAward {
  id: number;
  badge_id: number;
  name: string;
  description: string | null;
  icon: string;
  tone: Tone;
  note: string | null;
  awarded_on: string;
}

export interface WeeksInARow {
  current: number;
  longest: number;
  /** The latest week was missed with notice in time: the run is waiting. */
  paused: boolean;
}

/** A student's badges. */
export interface BadgeBoard {
  enabled: true;
  /** The student chose not to see achievements (managers still do). */
  hidden: boolean;
  families: BadgeFamily[];
  run: WeeksInARow;
  since: string | null;
  total: number;
  badges: BadgeState[];
  /** Surprise badges still to be found. */
  secrets: number;
  school: SchoolAward[];
  /** Earned since they last looked: a catalogue badge's key or "school:<award id>". */
  unseen: { ref: string; step: number }[];
  pinned: string[];
}

/** What the API answers: off for the school, hidden by the student, or the badges. */
export type Achievements = { enabled: false } | { enabled: true; hidden: true } | BadgeBoard;

/** Two figures for managers, about active students. */
export interface AchievementFigures {
  enabled: boolean;
  students: number;
  earned_lately: number;
  on_a_run: number;
}

/** A badge of the school's own, with who has it. */
export interface SchoolBadge {
  id: number;
  name: string;
  description: string | null;
  icon: string;
  tone: Tone;
  /** How many students have it. */
  awards_count: number;
  /** The latest awards; the rest come from BadgesApiService.awards(). */
  awards: SchoolBadgeAward[];
}

export interface SchoolBadgeAward {
  id: number;
  student: { id: number; name: string };
  note: string | null;
  awarded_on: string;
}
