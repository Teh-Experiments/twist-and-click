/** What says how far someone is from logging in: on students, teachers and managers. */
export interface Account {
  active: boolean;
  never_invited: boolean;
  invitation_pending: boolean;
}

export type AccountState = 'inactive' | 'neverInvited' | 'pending' | 'noClasses';

/** How each state is shown; `text` is a translation key. */
export const ACCOUNT_STATES: Record<
  AccountState,
  { text: string; tone: 'muted' | 'danger' | 'warning'; icon: string }
> = {
  inactive: { text: 'setup.accountInactive', tone: 'muted', icon: 'iconoirUserXmark' },
  neverInvited: { text: 'students.neverInvited', tone: 'danger', icon: 'iconoirMail' },
  pending: { text: 'students.pending', tone: 'warning', icon: 'iconoirMail' },
  noClasses: { text: 'students.filters.noClasses', tone: 'muted', icon: 'iconoirCalendar' },
};

/**
 * What there is to say about an account, the most important first; null when
 * all is well. `classes` is how many they are in, or null where it does not matter.
 */
export function accountState(a: Account, classes: number | null = null): AccountState | null {
  if (!a.active) return 'inactive';
  if (a.never_invited) return 'neverInvited';
  if (a.invitation_pending) return 'pending';
  return classes === 0 ? 'noClasses' : null;
}
