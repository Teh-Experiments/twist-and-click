import { accountState } from './account-status.utils';

describe('accountState', () => {
  const well = { active: true, never_invited: false, invitation_pending: false };

  it('says the most important thing first', () => {
    const all = { active: false, never_invited: true, invitation_pending: true };
    expect(accountState(all, 0)).toBe('inactive');
    expect(accountState({ ...all, active: true }, 0)).toBe('neverInvited');
    expect(accountState({ ...well, invitation_pending: true }, 0)).toBe('pending');
    expect(accountState(well, 0)).toBe('noClasses');
  });

  it('says nothing when all is well, or when classes do not matter', () => {
    expect(accountState(well, 2)).toBeNull();
    expect(accountState(well)).toBeNull();
  });
});
