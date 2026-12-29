/**
 * How this phone can put the app on its home screen: the browser asks the
 * person itself, or they follow the steps for an iPhone or iPad ("apple") or
 * for the menu of an Android browser ("menu").
 */
export type HomeScreenWay = 'ask' | 'apple' | 'menu';

/** What Chrome, Edge and Samsung Internet hand over when the app can be installed. Not in TypeScript's own types. */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
