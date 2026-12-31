import { CoverStudent } from '../../../../core/school.model';
import { coverGroups } from './cover-dialog.utils';

describe('coverGroups', () => {
  const person = (name: string, over: Partial<CoverStudent> = {}): CoverStudent => ({
    id: name.length,
    name,
    email: `${name.toLowerCase()}@example.com`,
    phone: null,
    level: 'Advanced',
    roles: ['leader'],
    fit: 'good',
    reasons: [],
    ...over,
  });
  const students = [
    person('Zoe'),
    person('Álvaro'),
    person('Cai', { fit: 'other', reasons: ['not_now', 'other_role'] }),
    person('Dan', { fit: 'other', reasons: ['other_role'] }),
    person('Eve', { fit: 'unavailable', reasons: ['busy'] }),
  ];
  const names = (search: string, everyone = false, list = students) =>
    coverGroups(list, search, everyone).map((g) => [g.key, ...g.students.map((s) => s.name)]);

  it('starts with those who suit the class, by name', () => {
    expect(names('')).toEqual([['good', 'Álvaro', 'Zoe']]);
  });

  it('adds the rest when asked for, those with less against them first', () => {
    expect(names('', true)).toEqual([
      ['good', 'Álvaro', 'Zoe'],
      ['other', 'Dan', 'Cai'],
      ['unavailable', 'Eve'],
    ]);
  });

  it('shows everyone at once when nobody suits it', () => {
    expect(names('', false, students.slice(3))).toEqual([
      ['other', 'Dan'],
      ['unavailable', 'Eve'],
    ]);
  });

  it('searches everyone, with or without accents', () => {
    expect(names('alva')).toEqual([['good', 'Álvaro']]);
    expect(names(' EVE ')).toEqual([['unavailable', 'Eve']]);
    expect(names('nobody')).toEqual([]);
  });
});
