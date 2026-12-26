import { term } from '../../../../../testing/fixtures';
import { renewalGroups, startsTicked, termBefore } from './renew-dialog.utils';

describe('renew dialog utils', () => {
  const ana = { id: 1, name: 'Ana', renewed: true, classes: [] };
  const ben = { id: 2, name: 'Ben', renewed: false, classes: [] };

  it('groups the students, leaving empty groups out', () => {
    expect(renewalGroups([ana, ben])).toEqual([
      { key: 'missing', students: [ben] },
      { key: 'renewed', students: [ana] },
    ]);
    expect(renewalGroups([ana]).map((g) => g.key)).toEqual(['renewed']);
  });

  it('ticks everyone for an empty term, and else only those already in it', () => {
    expect([...startsTicked({ term_empty: true, students: [ana, ben] })]).toEqual([1, 2]);
    expect([...startsTicked({ term_empty: false, students: [ana, ben] })]).toEqual([1]);
  });

  it('copies from the term just before', () => {
    const target = term({ id: 3, starts_on: '2027-03-01' });
    const others = [
      term({ id: 4, starts_on: '2027-06-01' }),
      term({ id: 1, starts_on: '2026-09-01' }),
      term({ id: 2, starts_on: '2027-01-01' }),
    ];
    expect(termBefore(target, others)?.id).toBe(2);
    expect(termBefore(target, [others[0]])?.id).toBe(4);
    expect(termBefore(target, [])).toBeUndefined();
  });
});
