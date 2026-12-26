import { holiday, term } from '../../../../testing/fixtures';
import {
  dateStatus,
  daysBetween,
  formatSpan,
  hoursLabel,
  sortByStatus,
  spanDays,
  termGaps,
  termOf,
  termProgress,
  termWeeks,
} from './setup-records.utils';

const span = (starts_on: string, ends_on: string) => ({ starts_on, ends_on });

describe('setup records', () => {
  it('counts days between plain dates, across a clock change', () => {
    expect(daysBetween('2026-10-20', '2026-10-30')).toBe(10);
    expect(daysBetween('2026-10-30', '2026-10-20')).toBe(-10);
    expect(spanDays(span('2026-12-24', '2026-12-26'))).toBe(3);
    expect(spanDays(span('2026-12-24', '2026-12-24'))).toBe(1);
  });

  it('says whether a span is running, coming or over, both ends included', () => {
    const r = span('2026-09-01', '2026-12-31');
    expect(dateStatus(r, '2026-08-31')).toBe('upcoming');
    expect(dateStatus(r, '2026-09-01')).toBe('current');
    expect(dateStatus(r, '2026-12-31')).toBe('current');
    expect(dateStatus(r, '2027-01-01')).toBe('past');
  });

  it('writes a span as a range, or one date', () => {
    expect(formatSpan(span('2026-09-01', '2026-12-31'), 'en').replace(/\s/g, ' ')).toBe(
      'Sep 1 – Dec 31, 2026',
    );
    expect(formatSpan(span('2026-12-24', '2026-12-24'), 'en')).toBe('Dec 24, 2026');
  });

  it('says how far a running term has got', () => {
    const t = term({ starts_on: '2026-09-01', ends_on: '2026-09-28' });
    expect(termWeeks(t)).toBe(4);
    expect(termWeeks(term({ starts_on: '2026-09-01', ends_on: '2026-09-29' }))).toBe(5);
    expect(termProgress(t, '2026-09-01')).toEqual({
      week: 1,
      weeks: 4,
      daysGone: 1,
      days: 28,
      daysLeft: 27,
    });
    expect(termProgress(t, '2026-09-15')).toMatchObject({ week: 3, daysLeft: 13 });
    expect(termProgress(t, '2026-09-28')).toMatchObject({ week: 4, daysGone: 28, daysLeft: 0 });
  });

  it('puts the running span first, then the next ones, then past ones latest first', () => {
    const rows = [
      { id: 1, ...span('2026-01-01', '2026-03-31') },
      { id: 2, ...span('2027-04-01', '2027-06-30') },
      { id: 3, ...span('2026-04-01', '2026-06-30') },
      { id: 4, ...span('2026-10-01', '2026-12-31') },
      { id: 5, ...span('2027-01-01', '2027-03-31') },
    ];
    expect(sortByStatus(rows, '2026-12-19').map((r) => r.id)).toEqual([4, 5, 2, 3, 1]);
  });

  it('finds the days no term covers, from today on', () => {
    const terms = [
      term({ id: 1, starts_on: '2026-04-01', ends_on: '2026-06-30' }),
      term({ id: 3, starts_on: '2027-01-11', ends_on: '2027-03-31' }),
      term({ id: 2, starts_on: '2026-09-01', ends_on: '2026-12-31' }),
      term({ id: 4, starts_on: '2027-04-01', ends_on: '2027-06-30' }),
    ];
    expect(termGaps(terms, '2026-12-19')).toEqual([span('2027-01-01', '2027-01-10')]);
    // A gap already under way starts today; one already over is left out.
    expect(termGaps(terms, '2026-07-15')).toEqual([
      span('2026-07-15', '2026-08-31'),
      span('2027-01-01', '2027-01-10'),
    ]);
    expect(termGaps([], '2026-12-19')).toEqual([]);
  });

  it('finds the term a holiday falls in by its first day', () => {
    const terms = [term({ id: 1, starts_on: '2026-09-01', ends_on: '2026-12-31' })];
    expect(termOf(holiday(), terms)?.id).toBe(1);
    expect(termOf(holiday({ starts_on: '2027-01-06', ends_on: '2027-01-06' }), terms)).toBe(
      undefined,
    );
  });

  it('writes minutes as hours', () => {
    expect(hoursLabel(450)).toBe('7 h 30 min');
    expect(hoursLabel(120)).toBe('2 h');
    expect(hoursLabel(45)).toBe('45 min');
    expect(hoursLabel(0)).toBe('0 h');
  });
});
