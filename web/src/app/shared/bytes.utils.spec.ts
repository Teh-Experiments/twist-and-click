import { formatBytes } from './bytes.utils';

describe('formatBytes', () => {
  it('picks the unit and writes numbers the local way', () => {
    expect(formatBytes(200, 'en')).toBe('1 KB');
    expect(formatBytes(800 * 1024, 'en')).toBe('800 KB');
    expect(formatBytes(2.5 * 1024 * 1024, 'es')).toBe('2,5 MB');
    expect(formatBytes(0, 'es')).toBe('0 MB');
    expect(formatBytes(12.25 * 1024 ** 3, 'en')).toBe('12.3 GB');
  });

  it('counts in octets in French', () => {
    expect(formatBytes(800 * 1024, 'fr')).toBe('800 Ko');
    expect(formatBytes(2.5 * 1024 * 1024, 'fr')).toBe('2,5 Mo');
    expect(formatBytes(3 * 1024 ** 3, 'fr-CA')).toBe('3 Go');
    expect(formatBytes(3 * 1024 ** 3, 'de')).toBe('3 GB');
  });
});
