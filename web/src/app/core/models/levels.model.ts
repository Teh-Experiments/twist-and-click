/** "My levels", as the API sends it (GET student/levels). */

/** Null in a style danced alone, which has no roles. */
export type LevelRole = 'leader' | 'follower' | null;

/** A level one of their roles went through. */
export interface LevelStep {
  level: { id: number; name: string };
  /** Its place on the style's ladder, from 1. */
  step: number;
  since: string;
  /** Null while they are in a class of this level. */
  until: string | null;
  current: boolean;
}

/** Where one role stands in a style. */
export interface RoleLevel {
  role: LevelRole;
  /** They dance this role in this style today. */
  active: boolean;
  /** The highest level of their classes of today; the highest reached when not active. */
  level: { id: number; name: string };
  step: number;
  since: string;
  /** The levels this role went through, the oldest first. */
  steps: LevelStep[];
}

export interface StyleLevels {
  discipline: { id: number; name: string; colour?: string | null };
  /** Every level of the style, the easiest first. */
  ladder: { id: number; name: string }[];
  active: boolean;
  /** Leader, then follower; a single one without role for a style danced alone. */
  roles: RoleLevel[];
}

export interface MyLevels {
  styles: StyleLevels[];
}
