import { formatBytes } from './bytes.utils';

describe('formatBytes', () => {
  it('picks the unit and writes numbers the local way', () => {
    expect(formatBytes(200, 'en')).toBe('1 KB');
    expect(formatBytes(800 * 1024, 'en')).toBe('800 KB');
    expect(formatBytes(2.5 * 1024 * 1024, 'es')).toBe('2,5 MB');
    expect(formatBytes(12.25 * 1024 ** 3, 'en')).toBe('12.3 GB');
  });
});
