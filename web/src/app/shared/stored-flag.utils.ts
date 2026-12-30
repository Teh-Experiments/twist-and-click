import { keepHere, readKept } from '../core/device-storage.utils';
import { installKey } from '../core/install-key.utils';

/**
 * A yes or no remembered on this device, for this school only (installKey).
 * Private browsing can refuse storage: it is then false.
 */
export function storedFlag(name: string): boolean {
  return readKept(installKey(name)) === '1';
}

/** Remembers a yes, or forgets it. Without storage it only lasts for this visit. */
export function storeFlag(name: string, on: boolean): void {
  keepHere(installKey(name), on ? '1' : null);
}
