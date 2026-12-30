import { installKey } from '../core/install-key.utils';

/**
 * A yes or no remembered on this device, for this school only (installKey).
 * Private browsing can refuse storage: it is then false.
 */
export function storedFlag(name: string): boolean {
  try {
    return localStorage.getItem(installKey(name)) === '1';
  } catch {
    return false;
  }
}

/** Remembers a yes, or forgets it. Without storage it only lasts for this visit. */
export function storeFlag(name: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(installKey(name), '1');
    else localStorage.removeItem(installKey(name));
  } catch {
    // The page keeps its own copy.
  }
}
