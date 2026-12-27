import { RankedRow, StatsColumn, StatsSort } from './stats-table.model';

type Value = number | string | null;

/** Compares two values; empty values always go last, whatever the direction. */
export function compareValues(a: Value, b: Value, dir: 'asc' | 'desc'): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  const order =
    typeof a === 'number' && typeof b === 'number'
      ? a - b
      : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  return dir === 'asc' ? order : -order;
}

/**
 * The rows in the order shown, with their ranking numbers. Sorted by a figure,
 * rows with the same figure share a number (1, 2, 2, 4); sorted by a name or
 * a date the number is just the position. Equal rows keep their given order.
 */
export function rankRows<T>(
  rows: T[],
  columns: StatsColumn<T>[],
  sort: StatsSort | null,
  ranked: boolean,
): RankedRow<T>[] {
  const column = sort ? columns.find((c) => c.key === sort.key) : undefined;
  const sorted =
    column && sort
      ? rows
          .map((row, i) => ({ row, i, v: column.value(row) }))
          .sort((a, b) => compareValues(a.v, b.v, sort.dir) || a.i - b.i)
      : rows.map((row, i) => ({ row, i, v: null as Value }));
  const byFigure = column !== undefined && !isText(column.type);

  let rank = 0;
  return sorted.map((r, i) => {
    if (!byFigure || i === 0 || r.v !== sorted[i - 1].v) rank = i + 1;
    return { rank: ranked ? rank : null, row: r.row };
  });
}

/** Columns of words, read from the left, as opposed to figures. */
export function isText(type: StatsColumn<unknown>['type']): boolean {
  return type === 'name' || type === 'text' || type === 'label';
}

/** Names and text read A to Z first; figures from the highest. */
export function firstDirection(type: StatsColumn<unknown>['type']): 'asc' | 'desc' {
  return isText(type) ? 'asc' : 'desc';
}

/** The fixed width of a column type in rem; the name column takes the rest. */
export const COLUMN_WIDTH: Record<StatsColumn<unknown>['type'], number> = {
  name: 0,
  count: 6.5,
  money: 7.75,
  wide: 10,
  text: 8,
  label: 16,
  percent: 10,
};

/**
 * The width of a column under its heading: a figure's column grows for a long
 * word ("Abwesenheiten"), which would run into the next heading, and one of
 * money for a long amount ("12.345.678,00 COP").
 */
export function columnWidth(
  type: StatsColumn<unknown>['type'],
  heading: string,
  { sortable = true, amounts = [] }: { sortable?: boolean; amounts?: string[] } = {},
): number {
  if (type !== 'count' && type !== 'money') return COLUMN_WIDTH[type];
  // About half a rem a letter, with the padding and, if it sorts, the arrow.
  const room = (text: string) => text.length * 0.5 + 1.5;
  const words = heading.split(/\s+/).map((word) => room(word) + (sortable ? 1 : 0));
  return Math.max(COLUMN_WIDTH[type], ...words, ...amounts.map(room));
}

/** The column of a button on every row. */
export const ACTION_WIDTH = 3.5;

/** The rank column, and the least room the name keeps before the table scrolls sideways. */
export const RANK_WIDTH = 3;
export const NAME_MIN_WIDTH = 12;
