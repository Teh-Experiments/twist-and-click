import { incomeStats } from '../../../../../testing/fixtures';
import { namesQuarter, quarterOf, termsAreQuarters } from './income-quarters.utils';

describe('income quarters', () => {
  const dates = (starts_on: string, ends_on: string) => ({ starts_on, ends_on });
  const year = (...terms: [string, string][]) => ({
    year: 2027,
    terms: terms.map(([from, to]) => ({
      ...incomeStats().terms[0],
      term: { ...incomeStats().terms[0].term, ...dates(from, to) },
    })),
  });

  it('finds the quarter a term falls inside', () => {
    expect(quarterOf(dates('2027-01-01', '2027-03-31'), 2027)).toBe(1);
    // A few days short of the quarter is still in it.
    expect(quarterOf(dates('2027-10-04', '2027-12-19'), 2027)).toBe(4);
    expect(quarterOf(dates('2027-03-31', '2027-04-01'), 2027)).toBeNull();
    // The same months of another year, or a term that crosses into this one.
    expect(quarterOf(dates('2026-01-01', '2026-03-31'), 2027)).toBeNull();
    expect(quarterOf(dates('2026-12-01', '2027-02-28'), 2027)).toBeNull();
    // Within one quarter number, but a whole year apart.
    expect(quarterOf(dates('2027-01-01', '2028-03-31'), 2027)).toBeNull();
    // Around the whole year.
    expect(quarterOf(dates('2026-09-01', '2028-06-30'), 2027)).toBeNull();
  });

  it('knows when the terms are the quarters', () => {
    expect(termsAreQuarters(incomeStats())).toBe(true);
    expect(termsAreQuarters(year())).toBe(true);
    // One across two quarters is enough to need both lists.
    expect(termsAreQuarters(year(['2027-01-01', '2027-03-31'], ['2027-09-01', '2027-12-31']))).toBe(
      false,
    );
    // Monthly terms: a quarter is the sum of three.
    expect(termsAreQuarters(year(['2027-01-01', '2027-01-31'], ['2027-02-01', '2027-02-28']))).toBe(
      false,
    );
  });

  it('sees a name that says its quarter already', () => {
    expect(namesQuarter('T1 2027', 1)).toBe(true);
    expect(namesQuarter('q1', 1)).toBe(true);
    expect(namesQuarter('T1 2027', 4)).toBe(false);
    expect(namesQuarter('T10', 1)).toBe(false);
    expect(namesQuarter('ene – mar 2027', 1)).toBe(false);
  });
});
