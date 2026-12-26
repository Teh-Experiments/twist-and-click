/** What the keyboard can reach next to a button that has gone. */
const REACHABLE = 'button:not([disabled]), a[href]';
/** How long the page may take to be drawn again before giving up. */
const TRIES = 20;
const WAIT = 25;

/**
 * Runs what a button does and leaves the keyboard where it was. A button that
 * waits is disabled, and one that is replaced ("I can't come" by "Withdraw")
 * leaves the page: either way the browser drops the focus, and the next Tab
 * would start from the top of the page. With `near`, a button that is gone
 * hands over to what is now in its place.
 */
export async function keepFocus<T>(work: () => Promise<T>, near = false): Promise<T> {
  const from = document.activeElement;
  const around = near ? ancestors(from) : [];
  try {
    return await work();
  } finally {
    if (from instanceof HTMLElement && from !== document.body) void restore(from, around);
  }
}

/** Everything around an element, the closest first, up to the page's content. */
function ancestors(el: Element | null): HTMLElement[] {
  const found: HTMLElement[] = [];
  const page = el?.closest('main') ?? document.body;
  let e = el?.parentElement;
  while (e && e !== page) {
    found.push(e);
    e = e.parentElement;
  }
  return found;
}

async function restore(from: HTMLElement, around: HTMLElement[]): Promise<void> {
  for (let i = 0; i < TRIES; i++) {
    await new Promise((done) => setTimeout(done, WAIT));
    // The page, or the person, already took it somewhere else.
    if (document.activeElement !== document.body) return;
    if (from.isConnected) {
      from.focus({ preventScroll: true });
    } else {
      const place = around.find((e) => e.isConnected);
      place?.querySelector<HTMLElement>(REACHABLE)?.focus({ preventScroll: true });
    }
  }
}
