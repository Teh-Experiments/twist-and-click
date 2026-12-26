import { avatarClass, initials } from './student-avatar.utils';

describe('student avatar utils', () => {
  it('takes up to two initials', () => {
    expect(initials('lola flores garcía')).toBe('LF');
    expect(initials('  Pepe ')).toBe('P');
    expect(initials('')).toBe('');
  });

  it('gives each student the same pastel every time', () => {
    expect(avatarClass(7)).toBe(avatarClass(7));
    expect(avatarClass(7)).toMatch(/\S/);
  });

  it('leaves out emoji and signs, which one letter would cut in half', () => {
    expect(initials('💃 Lola Flores')).toBe('LF');
    expect(initials('🕺 (Pepe)')).toBe('P');
    expect(initials('💃')).toBe('');
  });
});
