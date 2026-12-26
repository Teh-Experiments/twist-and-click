import { provideNgIconLoader, withCaching } from '@ng-icons/core';

/**
 * The app's icons (icons.config.ts) come in a file of their own, outside the
 * first download: start-up asks for it while the session loads, and every
 * <ng-icon> takes its drawing from it.
 */
export const loadAppIcons = () => import('./icons.config').then((m) => m.APP_ICONS);

export const provideAppIcons = () =>
  provideNgIconLoader(async (name) => (await loadAppIcons())[name] ?? '', withCaching());
