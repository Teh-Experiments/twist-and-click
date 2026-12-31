import { enrolment } from '../../testing/fixtures';
import { changedRole, enrolmentSpan, isEnded, isOver, showAtOnce } from './enrolment.utils';

describe('enrolment utils', () => {
  it('shows nothing for an enrolment covering the whole term', () => {
    expect(enrolmentSpan({ starts_on: null, ends_on: null }, 'en', '2026-10-10')).toEqual({
      from: null,
      until: null,
      ended: false,
      over: false,
    });
  });

  it('formats the first and last day and knows when it ended', () => {
    const span = enrolmentSpan(
      { starts_on: '2026-10-05', ends_on: '2026-10-09' },
      'en',
      '2026-10-10',
    );
    expect(span.from).toContain('5');
    expect(span.until).toContain('9');
    expect(span.ended).toBe(true);
    expect(isEnded({ ends_on: '2026-10-10' }, '2026-10-10')).toBe(false);
  });

  it('knows a change of role from leaving the class', () => {
    const before = enrolment({ id: 1, role: 'leader', ends_on: '2026-10-09' });
    const since = enrolment({ id: 2, role: 'follower', starts_on: '2026-10-10' });
    const today = '2026-10-10';
    expect(changedRole(before, [before, since], today)).toBe(true);
    expect(changedRole(since, [before, since], today)).toBe(false);
    // Gone, back in the same role after a while, or somebody else's.
    expect(changedRole(before, [before], today)).toBe(false);
    expect(changedRole(before, [before, { ...since, role: 'leader' }], today)).toBe(false);
    expect(changedRole(before, [before, { ...since, user_id: 99 }], today)).toBe(false);
  });

  it('is over when it ended or its term did', () => {
    const term = { id: 1, name: 'Autumn', starts_on: '2026-09-01', ends_on: '2026-12-20' };
    expect(isOver({ ends_on: null, term }, '2026-12-20')).toBe(false);
    expect(isOver({ ends_on: null, term }, '2026-12-21')).toBe(true);
    expect(isOver({ ends_on: '2026-10-09', term }, '2026-10-10')).toBe(true);
  });

  it('shows a choice at once, and puts it back unless it was saved', async () => {
    let shown = '';
    const choose = (save: () => Promise<unknown>) =>
      showAtOnce(
        () => (shown = 'new'),
        () => (shown = 'old'),
        save,
      );
    const saving = choose(async () => ({}));
    expect(shown).toBe('new');
    expect(await saving).toBe(true);
    expect(shown).toBe('new');
    expect(await choose(async () => false)).toBe(false);
    expect(shown).toBe('old');
    shown = '';
    await expect(choose(() => Promise.reject(new Error('x')))).rejects.toThrow('x');
    expect(shown).toBe('old');
  });
});
