import { dayByKey } from './grid-keys.utils';

describe('dayByKey', () => {
  const days = ['2027-01-04', '2027-01-05', '2027-01-12', '2027-01-20'];

  it.each([
    ['ArrowUp', '2027-01-05', '2027-01-04'],
    ['ArrowDown', '2027-01-05', '2027-01-12'],
    ['ArrowLeft', '2027-01-12', '2027-01-05'],
    ['ArrowRight', '2027-01-12', '2027-01-20'],
    ['Home', '2027-01-12', '2027-01-04'],
    ['End', '2027-01-04', '2027-01-20'],
    ['ArrowUp', '2027-01-04', undefined],
    ['Enter', '2027-01-04', undefined],
  ])('%s from %s goes to %s', (key, from, to) => {
    expect(dayByKey(days, from, key)).toBe(to);
  });

  it('goes nowhere without days', () => {
    expect(dayByKey([], undefined, 'End')).toBeUndefined();
  });
});
