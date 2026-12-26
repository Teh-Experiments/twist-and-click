import { autoColour } from '../../../../shared/discipline-colour.utils';
import { badgeLabel, badgesFor, disciplineBadges, studentBadges } from './discipline-badges.utils';

const shorts = (names: string[]) =>
  [...disciplineBadges(names.map((name, i) => ({ id: i + 1, name }))).values()].map((b) => b.short);

describe('disciplineBadges', () => {
  it('uses the initials of two words, or the first two letters of one', () => {
    expect(shorts(['Lindy hop', 'Balboa', 'West Coast Swing', 'Solo-jazz'])).toEqual([
      'LH',
      'BA',
      'WC',
      'SJ',
    ]);
  });

  it('keeps the letters different, the older discipline keeping its own', () => {
    expect(shorts(['Salsa', 'Samba', 'Salsa cubana'])).toEqual(['SA', 'SM', 'SC']);
    const badges = disciplineBadges([
      { id: 9, name: 'Samba' },
      { id: 2, name: 'Salsa' },
    ]);
    expect(badges.get(2)!.short).toBe('SA');
    expect(badges.get(9)!.short).toBe('SM');
    expect([...badges.keys()]).toEqual([9, 2]);
  });

  it('copes with accents, single letters, repeats and names without letters', () => {
    expect(shorts(['ñandú', 'X', 'X', 'Aa', 'Aa', '💃'])).toEqual([
      'ÑA',
      'X',
      'X2',
      'AA',
      'A2',
      '?',
    ]);
  });

  it('gives each badge the discipline name and colour', () => {
    const badge = disciplineBadges([
      { id: 1, name: 'Tango', colour: '#ff0000' },
      { id: 2, name: 'Zouk' },
    ]);
    expect(badge.get(1)).toEqual({ id: 1, name: 'Tango', short: 'TA', tint: '#ff0000' });
    expect(badge.get(2)!.tint).toBe(autoColour(2));
  });
});

describe('badgesFor', () => {
  it("lists a student's disciplines in the badges' order, skipping unknown ones", () => {
    const badges = disciplineBadges([
      { id: 3, name: 'Balboa' },
      { id: 1, name: 'Lindy hop' },
    ]);
    expect(badgesFor([1, 3, 99], badges).map((b) => b.short)).toEqual(['BA', 'LH']);
    expect(badgesFor(undefined, badges)).toEqual([]);
  });
});

describe('studentBadges', () => {
  const badges = disciplineBadges([
    { id: 3, name: 'Balboa' },
    { id: 1, name: 'Lindy hop' },
  ]);

  it('gives each discipline of the term its levels, named in the tooltip', () => {
    const mine = studentBadges(
      {
        discipline_ids: [1, 3],
        class_levels: [
          { discipline_id: 1, name: 'Open' },
          { discipline_id: 1, name: 'Advanced' },
        ],
        previous_discipline_ids: [3],
      },
      badges,
      'Summer',
    );
    expect(mine.map(badgeLabel)).toEqual(['Balboa', 'Lindy hop · Open, Advanced']);
    expect(mine.every((b) => !b.before)).toBe(true);
  });

  it('falls back on the disciplines of the term before, marked with its name', () => {
    const was = { discipline_ids: [], previous_discipline_ids: [1] };
    expect(studentBadges(was, badges, 'Summer')).toEqual([{ ...badges.get(1)!, before: 'Summer' }]);
    expect(studentBadges(was, badges)).toEqual([]);
    expect(studentBadges({}, badges, 'Summer')).toEqual([]);
  });
});
