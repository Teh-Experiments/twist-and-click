import { classSummary, classWithCounts, term } from '../../../../../testing/fixtures';
import { renewing } from '../../../../../testing/term-change.fixtures';
import { answerGroups, classChecks, overfull, termAfter, toEnrol } from './term-change.utils';

describe('term change utils', () => {
  const closed = [
    { class: classSummary(), role: null, runs: false, enrolled: false, added_later: false },
  ];
  const students = [
    renewing({ id: 1, name: 'Ana' }),
    renewing({ id: 2, name: 'Ben', going_on: true }),
    renewing({ id: 3, name: 'Íñigo', going_on: false }),
    // Signed up already, whatever was marked.
    renewing({ id: 4, name: 'Dan', going_on: false, enrolled: true }),
    renewing({ id: 5, name: 'Eva', going_on: true, classes: closed }),
  ];
  const ids = (list: { id: number }[]) => list.map((s) => s.id);

  it('groups the students by their answer, and searches with or without accents', () => {
    expect(answerGroups(students).map((g) => [g.key, ...ids(g.students)])).toEqual([
      ['unanswered', 1],
      ['stays', 2, 4, 5],
      ['leaves', 3],
    ]);
    expect(answerGroups(students, 'INI').map((g) => ids(g.students))).toEqual([[], [], [3]]);
  });

  it('enrols those marked who are not in the new term and have a class to go on with', () => {
    expect(ids(toEnrol(students))).toEqual([2]);
  });

  it('names the classes that would go over their room', () => {
    const classes = [
      classWithCounts({ id: 10, capacity: 10 }),
      classWithCounts({ id: 11, capacity: 5 }),
      classWithCounts({ id: 12, capacity: null }),
    ];
    expect(overfull([students[1]], classes).map((x) => [x.c.id, x.total])).toEqual([[10, 11]]);
    expect(overfull([], classes)).toEqual([]);
    // In it already, with a place from the waiting list: in its total too.
    const there = renewing({ classes: [{ ...renewing().classes[0], enrolled: true }] });
    expect(overfull([there], classes)).toEqual([]);
  });

  it('finds the classes worth a look', () => {
    // Everyone dances both roles, or all lead.
    const even = (total: number) => ({ leader: 0, follower: 0, both: total, total });
    const leaders = (total: number) => ({ leader: total, follower: 0, both: 0, total });
    const classes = [
      classWithCounts({ id: 1, counts: even(3) }),
      classWithCounts({ id: 2, counts: even(9), capacity: 8 }),
      classWithCounts({ id: 3, counts: leaders(9) }),
      classWithCounts({ id: 4, counts: even(5) }),
      classWithCounts({ id: 5, counts: leaders(0), active: false }),
    ];
    expect(classChecks(classes).map((x) => [x.c.id, !!x.gap, x.few, x.over])).toEqual([
      [1, false, true, false],
      [2, false, false, true],
      [3, true, false, false],
    ]);
  });

  it('suggests a term as long, from the day after', () => {
    expect(termAfter(term({ ends_on: '2026-12-31', period: 'quarterly' }))).toEqual({
      starts_on: '2027-01-01',
      ends_on: '2027-03-31',
      period: 'quarterly',
    });
    expect(termAfter(term({ ends_on: '2027-01-31', period: 'monthly' })).ends_on).toBe(
      '2027-02-28',
    );
  });
});
