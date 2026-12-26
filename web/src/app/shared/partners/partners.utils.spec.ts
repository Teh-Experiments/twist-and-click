import { enrolment } from '../../../testing/fixtures';
import { currentByStudent, partnerRole, rolesFit } from './partners.utils';

describe('partners utils', () => {
  it('knows the role that goes with another', () => {
    expect(partnerRole('leader')).toBe('follower');
    expect(partnerRole('follower')).toBe('leader');
    expect(partnerRole('both')).toBe('both');
    expect(partnerRole(null)).toBe('both');
  });

  it('says which roles can dance together', () => {
    expect(rolesFit('leader', 'follower')).toBe(true);
    expect(rolesFit('leader', 'leader')).toBe(false);
    expect(rolesFit('leader', 'both')).toBe(true);
    expect(rolesFit('both', 'both')).toBe(true);
    expect(rolesFit(null, 'both')).toBe(false);
    expect(rolesFit('both', null)).toBe(false);
  });

  it('keeps the enrolments that still count', () => {
    const map = currentByStudent(
      [
        enrolment({ id: 1, user_id: 20, ends_on: '2026-10-01' }),
        enrolment({ id: 2, user_id: 20, starts_on: '2026-10-02' }),
        enrolment({ id: 3, user_id: 21, ends_on: '2026-10-01' }),
      ],
      '2026-10-05',
    );
    expect([...map.keys()]).toEqual([20]);
    expect(map.get(20)!.id).toBe(2);
  });
});
