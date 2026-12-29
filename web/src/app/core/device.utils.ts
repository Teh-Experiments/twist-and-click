/** An iPhone or an iPad, which says it is a Mac but has a touch screen. */
export function isAppleTouch(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  return (
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1)
  );
}

export function isAndroid(): boolean {
  return navigator.userAgent.includes('Android');
}

/** A phone or a tablet: what they point with is a finger. */
export function isTouch(): boolean {
  return matches('(pointer: coarse)');
}

/**
 * Whether this is the app opened from the home screen, not a page of the
 * browser. Android opens it as "minimal-ui", which the manifest asks for first.
 */
export function isOnHomeScreen(): boolean {
  return (
    (navigator as { standalone?: boolean }).standalone === true ||
    matches('(display-mode: standalone), (display-mode: minimal-ui)')
  );
}

function matches(query: string): boolean {
  return globalThis.matchMedia?.(query).matches ?? false;
}
