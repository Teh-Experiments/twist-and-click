import { inHours, studentSession } from '../../../../testing/fixtures';
import { awayDates, firstPicks, onPause, overLimit, partnersTold } from './away.utils';

describe('away utils', () => {
  const now = Date.now();
  const list = [
    studentSession({ id: 1, partner: { name: 'Ana', coming: true } }),
    studentSession({ id: 2, deadline: inHours(-1), partner: { name: 'Ana', coming: true } }),
    studentSession({ id: 3, absence: { id: 9, late: false, noticed_at: inHours(-1) } }),
    studentSession({ id: 4, my_spot: { id: 5, role: 'leader' }, can_report: false }),
    studentSession({ id: 5, can_report: false, limit_reached: true }),
    studentSession({ id: 6, status: 'cancelled' }),
    studentSession({ id: 7, paused: true }),
    studentSession({ id: 8, starts_at: inHours(-1) }),
    studentSession({ id: 9, term_id: 8, partner: { name: 'Eva', coming: false } }),
  ];
  const dates = awayDates(list, now);

  it('knows a pause that covers a class to come', () => {
    expect(onPause(list, now)).toBe(true);
    expect(onPause([studentSession({ id: 1 })], now)).toBe(false);
    expect(onPause([studentSession({ paused: true, starts_at: inHours(-1) })], now)).toBe(false);
  });

  it('keeps the dates still to be held, with what can be done about each', () => {
    expect(dates.map((d) => [d.session.id, d.state, d.inTime])).toEqual([
      [1, 'open', true],
      [2, 'open', false],
      [3, 'told', true],
      [4, 'spot', true],
      [5, 'limit', true],
      [9, 'open', true],
    ]);
  });

  it('ticks every open one, up to what is left of each term', () => {
    expect([...firstPicks(dates, null)]).toEqual([1, 2, 9]);
    expect([...firstPicks(dates, { max: 3, used: { 7: 2 } })]).toEqual([1, 9]);
  });

  it('knows when the ticks go over the limit of a term', () => {
    const use = { max: 2, used: { 7: 1 } };
    expect(overLimit(dates, new Set([1, 9]), use)).toBe(false);
    expect(overLimit(dates, new Set([1, 2]), use)).toBe(true);
    expect(overLimit(dates, new Set([1, 2]), null)).toBe(false);
  });

  it('names each partner who is told once', () => {
    expect(partnersTold(dates, new Set([1, 2, 9]))).toEqual(['Ana']);
  });
});
