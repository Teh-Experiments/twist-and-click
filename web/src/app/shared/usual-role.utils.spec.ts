import { classSummary, enrolment } from '../../testing/fixtures';
import { usualRole } from './usual-role.utils';

describe('usualRole', () => {
  it('starts from the role in the same discipline, else the only one they have', () => {
    const roles = [
      { discipline_id: 1, role: 'leader' as const },
      { discipline_id: 2, role: 'follower' as const },
    ];
    expect(usualRole({ roles }, 2)).toBe('follower');
    expect(usualRole({ roles }, 3)).toBeNull();
    expect(usualRole({ roles: roles.slice(0, 1) }, 3)).toBe('leader');
    expect(usualRole({ roles: [] }, 1)).toBeNull();
    expect(usualRole({}, 1)).toBeNull();
  });

  it('reads the latest role from their enrolments', () => {
    const cls = classSummary();
    const at = (starts_on: string) => ({ id: 1, name: 'T', starts_on, ends_on: starts_on });
    const enrolments = [
      enrolment({ role: 'leader', class: cls, term: at('2026-01-01') }),
      enrolment({ role: 'follower', class: cls, term: at('2026-09-01') }),
      enrolment({ role: null, class: cls, term: at('2026-10-01') }),
    ];
    expect(usualRole({ enrolments }, cls.discipline.id)).toBe('follower');
  });
});
