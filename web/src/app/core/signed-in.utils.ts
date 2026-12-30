import { keepHere, readKept } from './device-storage.utils';
import { installKey } from './install-key.utils';

/** Per install: two schools in folders of one website have accounts of their own. */
function key(): string {
  return installKey('account');
}

/** Notes who this browser is logged in as, for its other tabs. */
export function noteAccount(id: number): void {
  keepHere(key(), String(id));
}

/**
 * Has somebody else logged in, in another tab of this browser, since this page
 * was theirs? Without storage nobody knows, and the API still refuses what isn't theirs.
 */
export function someoneElse(mine: number | undefined): boolean {
  const now = readKept(key());
  return mine !== undefined && now !== null && now !== String(mine);
}

/** Calls back when another tab notes who is logged in. */
export function onAccountNoted(then: () => void): void {
  addEventListener('storage', (e) => {
    if (e.key === key()) then();
  });
}
