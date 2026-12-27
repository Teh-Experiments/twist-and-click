import { StatusTone } from '../ui/status-badge/status-badge.component';

/**
 * What a column holds, which fixes its width and alignment: the name takes
 * the space left, counts and attendance have fixed widths, so tables stacked
 * on a page line up column under column. Text reads from the left: `text` is
 * short (a role), `label` longer (a class). Money is as wide as its longest
 * amount needs.
 */
export type StatsColumnType = 'name' | 'count' | 'money' | 'wide' | 'text' | 'label' | 'percent';

export type SortDirection = 'asc' | 'desc';

export interface StatsSort {
  key: string;
  dir: SortDirection;
}

/** Where a name, class or date leads. */
export interface StatsLink {
  path: (string | number)[];
  query?: Record<string, string | number>;
}

/** A small badge in a cell, such as "Leaders short: 1". */
export interface StatsNote {
  key: string;
  params?: Record<string, unknown>;
  tone: StatusTone;
}

/** A button at the end of every row, such as "Give a badge". */
export interface StatsAction<T> {
  /** Translation key of its text. */
  label: string;
  icon: string;
  /** Whose row it is, for screen readers. */
  about: (row: T) => string;
  disabled?: (row: T) => boolean;
}

export interface StatsColumn<T> {
  key: string;
  /** Translation key of the heading. */
  label: string;
  type: StatsColumnType;
  /** What the column sorts and ranks by, and shows when there is no text. Null shows "—". */
  value: (row: T) => number | string | null;
  /** What to show instead of the value (already formatted). */
  text?: (row: T) => string;
  /** The text is a translation key. */
  translate?: boolean;
  /** Grey text after the value, such as "/ 8". */
  muted?: (row: T) => string | null;
  /** Grey line under a name, such as "Joined 3 Oct". */
  detail?: (row: T) => string | null;
  note?: (row: T) => StatsNote | null;
  link?: (row: T) => StatsLink | null;
  /** Default true. */
  sortable?: boolean;
  /** The figure shown beside the name on phones; by default the attendance column. */
  main?: boolean;
}

/** A row as the table draws it: its ranking number (if ranked) and the row itself. */
export interface RankedRow<T> {
  rank: number | null;
  row: T;
}
