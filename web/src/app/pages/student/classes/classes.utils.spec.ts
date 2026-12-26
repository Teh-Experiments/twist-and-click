import { classSummary, enrolment } from '../../../../testing/fixtures';
import { myClass, pastClass } from '../../../../testing/student-classes.fixtures';
import { byTerm, classLine, markOf, pastByTerm } from './classes.utils';

describe('classes utils', () => {
  it('groups classes by term', () => {
    const groups = byTerm([
      myClass({ enrolment: enrolment({ id: 1 }) }),
      myClass({ enrolment: enrolment({ id: 2, term: undefined }) }),
      myClass({ enrolment: enrolment({ id: 3 }) }),
    ]);
    expect(groups.map((g) => [g.term, g.items.map((c) => c.enrolment.id)])).toEqual([
      ['Autumn', [1, 3]],
      ['', [2]],
    ]);
  });

  it('groups what they took before by term, with the days it covers', () => {
    const early = pastClass({ from: '2025-12-15', until: '2026-07-15' });
    const other = pastClass({ term: { id: 2, name: 'Winter' } });
    const groups = pastByTerm([pastClass(), early, other]);
    expect(groups.map((g) => [g.name, g.items.length, g.from, g.until])).toEqual([
      ['Spring', 2, '2025-12-15', '2026-07-15'],
      ['Winter', 1, '2026-01-01', '2026-06-30'],
    ]);
  });

  it('says when, where and with whom a class is', () => {
    expect(classLine(classSummary(), 'en')).toBe('Tuesday 19:00–20:00 · Big room · Marta');
    expect(classLine(classSummary({ teacher_name: null }), 'es')).toBe(
      'Martes 19:00–20:00 · Big room',
    );
  });

  it('draws every way of missing a class the same', () => {
    expect((['notice', 'late', 'no_show'] as const).map(markOf)).toEqual([
      'missed',
      'missed',
      'missed',
    ]);
    expect(markOf('ahead')).toBe('ahead');
  });
});
