import { myLevels } from '../../../testing/progress.fixtures';
import { autoColour } from '../discipline-colour.utils';
import { levelViews, rolePath } from './levels.utils';

describe('levelViews', () => {
  const [lindy, solo] = levelViews(myLevels().styles, 'en');

  it('gives each style its colour and a column per role', () => {
    expect(lindy).toMatchObject({ id: 1, name: 'Lindy hop', active: true });
    expect(lindy.tint).toBe(autoColour(1));
    expect(lindy.roles.map((r) => [r.label, r.level, r.step, r.of])).toEqual([
      ['roles.leader', 'Advanced', 3, 3],
      ['roles.follower', 'Beginners', 1, 3],
    ]);
  });

  it('marks the last level of a ladder of several as the top', () => {
    expect(lindy.roles.map((r) => r.top)).toEqual([true, false]);
    // A style with a single level has no top to reach.
    expect(solo.roles[0].top).toBe(false);
  });

  it('says since when for a role they dance, and until when for one they left', () => {
    expect(lindy.roles[0].when).toEqual({ key: 'levels.since', date: 'Jan 2027' });
    expect(solo).toMatchObject({ active: false });
    expect(solo.roles[0]).toMatchObject({
      label: null,
      active: false,
      when: { key: 'levels.until', date: 'Dec 2026' },
    });
  });

  it('lists the levels a role went through only when there were several', () => {
    expect(lindy.roles[0].path).toEqual([
      { name: 'Beginners', when: 'Sep – Dec 2026', current: false },
      { name: 'Advanced', when: 'Jan 2027', current: true },
    ]);
    expect(lindy.roles[1].path).toEqual([]);
    expect(solo.roles[0].path).toEqual([]);
  });

  it('lists every level of a role for who wants the single ones too', () => {
    const follower = myLevels().styles[0].roles[1];
    expect(rolePath(follower, 'en')).toEqual([
      { name: 'Beginners', when: 'Jan 2027', current: true },
    ]);
  });
});
