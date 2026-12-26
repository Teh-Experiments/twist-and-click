/** A yes or no remembered on this device. Private browsing can refuse storage: it is then false. */
export function storedFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/** Remembers a yes, or forgets it. Without storage it only lasts for this visit. */
export function storeFlag(key: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    // The page keeps its own copy.
  }
}
