import { formatLength } from './recap.utils';

describe('formatLength', () => {
  it('writes minutes and seconds', () => {
    expect(formatLength(125)).toBe('2:05');
    expect(formatLength(8)).toBe('0:08');
    expect(formatLength(300)).toBe('5:00');
  });
});
