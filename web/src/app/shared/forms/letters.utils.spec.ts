import { letterCount } from './letters.utils';

describe('letterCount', () => {
  it('counts an emoji and an accent as one letter, and nothing as none', () => {
    expect(letterCount('añil')).toBe(4);
    expect(letterCount('hi 💃')).toBe(4);
    expect(letterCount(null)).toBe(0);
  });
});
