type Place = 'localStorage' | 'sessionStorage';

/**
 * What this browser keeps under a name, on this device or (sessionStorage) for
 * this tab; null when there is nothing. A browser can refuse to keep things,
 * also to say what it kept (private browsing, cookies blocked): then there never is.
 */
export function readKept(name: string, where: Place = 'localStorage'): string | null {
  try {
    return window[where].getItem(name);
  } catch {
    return null;
  }
}

/** Keeps it, or with null forgets it. When the browser refuses, the page goes on without. */
export function keepHere(name: string, value: string | null, where: Place = 'localStorage'): void {
  try {
    if (value === null) window[where].removeItem(name);
    else window[where].setItem(name, value);
  } catch {
    // The page that asked keeps its own copy for this visit.
  }
}
