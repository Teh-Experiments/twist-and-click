import { ClassWithCounts } from '../../../../core/school.model';
import { classSummary, classWithCounts } from '../../../../../testing/fixtures';
import { RoomSearch, SEARCH, roomFit, roomGroups } from './room-finder.utils';

describe('room finder', () => {
  const partnered = { ...classSummary().discipline, partnered: true };
  const make = (
    leader: number,
    follower: number,
    both = 0,
    over: Partial<ClassWithCounts> = {},
  ): ClassWithCounts =>
    classWithCounts({
      discipline: partnered,
      capacity: 20,
      counts: { leader, follower, both, total: leader + follower + both },
      ...over,
    });

  it('needs a student whose role is short, not counting those who dance both', () => {
    expect(roomFit(make(3, 5), 'leader')).toBe('needed');
    expect(roomFit(make(3, 5), 'follower')).toBe('uneven');
    expect(roomFit(make(3, 5, 2), 'leader')).toBe('room');
  });

  it('has room, but would leave someone without a partner, when it is balanced', () => {
    expect(roomFit(make(5, 5), 'leader')).toBe('uneven');
    expect(roomFit(make(5, 5, 1), 'leader')).toBe('room');
    expect(roomFit(make(0, 0), 'leader')).toBe('room');
  });

  it('looks only at the places when there is no role', () => {
    expect(roomFit(make(3, 5), null)).toBe('room');
    expect(
      roomFit(make(0, 0, 0, { discipline: { ...partnered, partnered: false } }), 'leader'),
    ).toBe('room');
    expect(roomFit(make(3, 5, 0, { capacity: 8 }), 'leader')).toBe('full');
    expect(roomFit(make(30, 32, 0, { capacity: null }), 'leader')).toBe('needed');
  });

  it('groups the classes of the level, the best first', () => {
    const level = { id: 9, name: 'Advanced', position: 3 };
    const classes = [
      make(3, 5, 0, { id: 1, capacity: 8 }),
      make(5, 5, 0, { id: 2 }),
      make(3, 5, 0, { id: 3 }),
      make(3, 5, 0, { id: 4, level }),
    ];
    const ids = (levelId: number | null) =>
      roomGroups(classes, { levelId, role: 'leader' }).map((g) => [
        g.fit,
        ...g.classes.map((c) => c.id),
      ]);
    expect(ids(null)).toEqual([
      ['needed', 3, 4],
      ['uneven', 2],
      ['full', 1],
    ]);
    expect(ids(9)).toEqual([['needed', 4]]);
  });

  it('is written in the address, and read back whatever it says', () => {
    const search = (levelId: number | null, role: RoomSearch['role']) => ({ levelId, role });
    for (const [text, value] of [
      ['12.leader', search(12, 'leader')],
      ['12', search(12, null)],
      ['.follower', search(null, 'follower')],
      [null, search(null, null)],
    ] as const) {
      expect(SEARCH.write(value)).toBe(text);
      expect(SEARCH.read(text)).toEqual(value);
    }
    expect(SEARCH.read('x.both')).toEqual(search(null, null));
  });
});
