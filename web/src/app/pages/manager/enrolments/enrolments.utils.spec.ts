import { TestBed } from '@angular/core/testing';
import { classSummary, classWithCounts } from '../../../../testing/fixtures';
import { EnrolmentsService } from './enrolments.service';

describe('EnrolmentsService', () => {
  const service = () => TestBed.inject(EnrolmentsService);

  it('finds the role that is short, counting both-role students as flexible', () => {
    expect(service().gap(classWithCounts())).toEqual({ role: 'leader', count: 2 });
    expect(
      service().gap(classWithCounts({ counts: { leader: 7, follower: 4, both: 1, total: 12 } })),
    ).toEqual({ role: 'follower', count: 2 });
    expect(
      service().gap(classWithCounts({ counts: { leader: 4, follower: 6, both: 2, total: 12 } })),
    ).toBeNull();
  });

  it('has no gap for empty or unpartnered classes', () => {
    expect(
      service().gap(classWithCounts({ counts: { leader: 0, follower: 0, both: 0, total: 0 } })),
    ).toBeNull();
    const solo = classWithCounts({
      ...classSummary({ discipline: { id: 2, name: 'Tango', partnered: false, colour: null } }),
      counts: { leader: 0, follower: 5, both: 0, total: 5 },
    });
    expect(service().gap(solo)).toBeNull();
  });

  it('counts the students without a role, but not where nobody has one', () => {
    const counts = { leader: 4, follower: 4, both: 0, total: 9 };
    const unsaid = classWithCounts({ weekday: 2, counts });
    expect(service().withoutRole(unsaid)).toBe(1);
    const solo = classSummary({
      discipline: { id: 2, name: 'Tango', partnered: false, colour: null },
    });
    expect(service().withoutRole(classWithCounts({ ...solo, counts }))).toBe(0);
    const only = { unbalanced: true, waited: false };
    expect(service().byWeekday([unsaid], only, 'en')).toHaveLength(1);
  });

  it('groups classes by weekday, optionally only the unbalanced ones or those with a waiting list', () => {
    const classes = [
      classWithCounts({ id: 1, weekday: 2 }),
      classWithCounts({
        id: 2,
        weekday: 2,
        counts: { leader: 5, follower: 5, both: 0, total: 10 },
      }),
      classWithCounts({
        id: 3,
        weekday: 4,
        waiting: 2,
        counts: { leader: 5, follower: 5, both: 0, total: 10 },
      }),
    ];
    const all = service().byWeekday(classes, { unbalanced: false, waited: false }, 'en');
    expect(all.map((d) => [d.name, d.classes.map((c) => c.id)])).toEqual([
      ['Tuesday', [1, 2]],
      ['Thursday', [3]],
    ]);
    const short = service().byWeekday(classes, { unbalanced: true, waited: false }, 'en');
    expect(short.map((d) => [d.id, d.classes.map((c) => c.id)])).toEqual([['day-2', [1]]]);
    const waited = service().byWeekday(classes, { unbalanced: false, waited: true }, 'en');
    expect(waited.map((d) => [d.id, d.classes.map((c) => c.id)])).toEqual([['day-4', [3]]]);
  });

  it('groups them by how well they suit a student, naming the role where it matters', () => {
    const classes = [
      classWithCounts({ id: 1 }),
      classWithCounts({ id: 2, counts: { leader: 5, follower: 5, both: 0, total: 10 } }),
      classWithCounts({ id: 3, capacity: 1 }),
    ];
    const found = service().byFit(classes, { levelId: null, role: 'leader' });
    expect(found.map((g) => [g.id, g.key, g.classes.map((c) => c.id)])).toEqual([
      ['needed', 'enrolments.finder.fit.needed.leader', [1]],
      ['uneven', 'enrolments.finder.fit.uneven.leader', [2]],
      ['full', 'enrolments.finder.fit.full', [3]],
    ]);
  });
});
