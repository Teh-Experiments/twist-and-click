/** A student's progress page, as the API sends it (GET student/progress). */
import type { TermGoal } from './engagement.model';

export type ProgressPeriod = 'term' | 'year' | 'all';

/** What happened in a stretch of time. "held" and "attendance" are about the student's own classes. */
export interface ProgressSummary {
  held: number;
  own_danced: number;
  /** Between 0 and 1; null when no class of theirs was held. */
  attendance: number | null;
  /** Their classes danced, plus covered spots and recoveries. */
  danced: number;
  minutes: number;
  spots: number;
  recoveries: number;
  notices: number;
  late: number;
}

export type ActivityKind = 'class' | 'spot' | 'recovery';
export type ActivityOutcome = 'danced' | 'notice' | 'late' | 'no_show';

/** One class, covered spot or recovery on a day of the last twelve weeks. */
export interface ActivityItem {
  date: string;
  kind: ActivityKind;
  outcome: ActivityOutcome;
  /** Null for a recovery, which has no class. */
  discipline: { id: number; name: string; colour?: string | null } | null;
  level: string | null;
  start: string | null;
}

export interface ProgressWeek {
  /** The Monday. */
  week: string;
  danced: number;
  minutes: number;
  /** Classes danced by dance style; id 0 for recoveries. */
  parts: { id: number; danced: number }[];
}

export interface StyleCount {
  id: number;
  name: string;
  colour?: string | null;
  danced: number;
  minutes: number;
}

export interface PersonalBests {
  /** The day of their first class danced; null before it. */
  since: string | null;
  danced: number;
  minutes: number;
  busiest_week: { week: string; danced: number } | null;
  best_term: { name: string; held: number; attendance: number } | null;
}

export interface StudentProgress {
  period: ProgressPeriod;
  term: { id: number; name: string } | null;
  summary: ProgressSummary;
  /** Their own goal for the term (classes null until they set one); only for the term period. */
  goal?: TermGoal | null;
  /** The term before this one, to compare with; only for the term period. */
  previous: (ProgressSummary & { name: string }) | null;
  disciplines: StyleCount[];
  roles: { leader: number; follower: number; both: number };
  activity: {
    from: string;
    to: string;
    days: ActivityItem[];
    holidays: { name: string; starts_on: string; ends_on: string }[];
  };
  weeks: ProgressWeek[];
  /** Every style in their history. */
  styles: { id: number; name: string; colour?: string | null }[];
  bests: PersonalBests;
}
