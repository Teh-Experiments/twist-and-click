import { SOFT, STRONG, pastelFor } from './tone.utils';

describe('tone utils', () => {
  it('gives every tone a soft and a strong fill', () => {
    for (const tone of Object.keys(SOFT) as (keyof typeof SOFT)[]) {
      expect(SOFT[tone]).toMatch(/^bg-/);
      expect(STRONG[tone]).toMatch(/^bg-/);
    }
  });

  it('picks the same pastel for the same number', () => {
    expect(pastelFor(0)).toBe('peach');
    expect(pastelFor(5)).toBe('pink');
    expect(pastelFor(5)).toBe(pastelFor(9));
    expect(pastelFor(-2)).toBe('mint');
    expect(pastelFor(3.7)).toBe('sky');
  });
});
