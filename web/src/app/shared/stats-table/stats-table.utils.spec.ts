import { StatsColumn } from './stats-table.model';
import { compareValues, firstDirection, rankRows, columnWidth } from './stats-table.utils';

interface Row {
  name: string;
  n: number | null;
}

const columns: StatsColumn<Row>[] = [
  { key: 'name', label: 'Name', type: 'name', value: (r) => r.name },
  { key: 'n', label: 'N', type: 'count', value: (r) => r.n },
];
const rows: Row[] = [
  { name: 'Bea', n: 2 },
  { name: 'ana', n: 5 },
  { name: 'Carla', n: null },
  { name: 'Dani', n: 2 },
];

describe('stats table utils', () => {
  it('compares numbers and text, empty values last either way', () => {
    expect(compareValues(1, 2, 'asc')).toBeLessThan(0);
    expect(compareValues(1, 2, 'desc')).toBeGreaterThan(0);
    expect(compareValues('ana', 'Bea', 'asc')).toBeLessThan(0);
    expect(compareValues('2026-12-01', '2026-11-30', 'asc')).toBeGreaterThan(0);
    expect(compareValues(null, 1, 'asc')).toBe(1);
    expect(compareValues(null, 1, 'desc')).toBe(1);
    expect(compareValues(1, null, 'desc')).toBe(-1);
    expect(compareValues(null, null, 'asc')).toBe(0);
  });

  it('ranks by a figure, sharing the number on ties', () => {
    const ranked = rankRows(rows, columns, { key: 'n', dir: 'desc' }, true);
    expect(ranked.map((r) => [r.rank, r.row.name])).toEqual([
      [1, 'ana'],
      [2, 'Bea'],
      [2, 'Dani'],
      [4, 'Carla'],
    ]);
  });

  it('numbers by position when sorted by name, and leaves rows as given with no sort', () => {
    const byName = rankRows(rows, columns, { key: 'name', dir: 'asc' }, true);
    expect(byName.map((r) => [r.rank, r.row.name])).toEqual([
      [1, 'ana'],
      [2, 'Bea'],
      [3, 'Carla'],
      [4, 'Dani'],
    ]);
    expect(rankRows(rows, columns, null, false).map((r) => [r.rank, r.row.name])).toEqual([
      [null, 'Bea'],
      [null, 'ana'],
      [null, 'Carla'],
      [null, 'Dani'],
    ]);
    expect(rankRows(rows, columns, { key: 'missing', dir: 'asc' }, false)[0].row.name).toBe('Bea');
  });

  it('gives a long heading the room it needs', () => {
    expect(columnWidth('count', 'Late')).toBe(6.5);
    expect(columnWidth('count', 'Waren da')).toBe(6.5);
    expect(columnWidth('count', 'Abwesenheiten')).toBe(9);
    expect(columnWidth('percent', 'Anwesenheit')).toBe(10);
    // Without the arrow to sort by it, it needs less.
    expect(columnWidth('count', 'Abwesenheiten', { sortable: false })).toBe(8);
  });

  it('widens a column of money for a long amount', () => {
    expect(columnWidth('money', 'Total', { amounts: ['9.928,50 €', '0 €'] })).toBe(7.75);
    expect(columnWidth('money', 'Total', { amounts: ['12.345.678,00 COP'] })).toBe(10);
  });

  it('sorts names A to Z first and figures from the highest', () => {
    expect(firstDirection('name')).toBe('asc');
    expect(firstDirection('text')).toBe('asc');
    expect(firstDirection('label')).toBe('asc');
    expect(firstDirection('count')).toBe('desc');
    expect(firstDirection('percent')).toBe('desc');
  });
});
