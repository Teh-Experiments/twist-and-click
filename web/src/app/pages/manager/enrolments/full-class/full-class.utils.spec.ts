import { classWithCounts } from '../../../../../testing/fixtures';
import { isFull, overLimit, placesText } from './full-class.utils';

describe('full class utils', () => {
  const having = (total: number, capacity: number | null = 10) =>
    classWithCounts({ capacity, counts: { leader: total, follower: 0, both: 0, total } });

  it('says how full a class is and how many are over its limit', () => {
    expect([8, 10, 12].map((n) => isFull(having(n)))).toEqual([false, true, true]);
    expect([8, 10, 12].map((n) => overLimit(having(n)))).toEqual([0, 0, 2]);
    expect(overLimit(having(8), 13)).toBe(3);
    expect(placesText(having(8))).toEqual({
      key: 'enrolments.places',
      params: { n: 8, max: 10, over: 0 },
    });
    expect(placesText(having(10))!.key).toBe('enrolments.full');
    expect(placesText(having(12))).toEqual({
      key: 'enrolments.overCapacity',
      params: { n: 12, max: 10, over: 2 },
    });
  });

  it('never fills a class that takes any number', () => {
    expect(isFull(having(90, null))).toBe(false);
    expect(overLimit(having(90, null))).toBe(0);
    expect(placesText(having(90, null))).toBeNull();
  });
});
