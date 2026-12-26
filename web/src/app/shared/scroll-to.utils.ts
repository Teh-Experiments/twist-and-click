/** How long the page may keep moving while its cards load. */
const SETTLE_MS = 3000;
/** Set by the CDK on <html> while a sheet or dialog is open. */
const LOCK = 'cdk-global-scrollblock';

/**
 * Runs `scroll` once the page can move. An open sheet or dialog keeps the
 * page still, and as it closes it puts the page back at the height it had: a
 * link inside one opens its page before that, so scrolling has to wait for it.
 * Returns a way to give up waiting.
 */
export function whenPageCanScroll(scroll: () => void): () => void {
  const page = document.documentElement;
  const open = () => page.classList.contains(LOCK);
  if (!open()) {
    scroll();
    return () => undefined;
  }
  const watch = new MutationObserver(() => {
    if (open()) return;
    watch.disconnect();
    scroll();
  });
  watch.observe(page, { attributeFilter: ['class'] });
  return () => watch.disconnect();
}

/**
 * Scrolls to an element of a page that is still loading: cards that fill in
 * above it push it down, so it is brought back into view until the page
 * settles or the person scrolls themselves.
 */
export function scrollToWhileLoading(el: Element): void {
  const go = () => el.scrollIntoView({ block: 'start' });
  const resized = new ResizeObserver(go);
  const own = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const stop = () => {
    clearTimeout(timer);
    giveUp();
    resized.disconnect();
    for (const e of own) removeEventListener(e, stop);
  };
  const timer = setTimeout(stop, SETTLE_MS);
  for (const e of own) addEventListener(e, stop, { passive: true });
  const giveUp = whenPageCanScroll(go);
  // The column it is in can grow beside a longer one, and the page stay as tall.
  for (let box: Element | null = el; box; box = box.parentElement) resized.observe(box);
}
