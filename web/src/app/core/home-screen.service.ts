import { Injectable, computed, signal } from '@angular/core';
import { storeFlag, storedFlag } from '../shared/stored-flag.utils';
import { isAndroid, isAppleTouch, isOnHomeScreen, isTouch } from './device.utils';
import { HomeScreenWay, InstallPromptEvent } from './models/home-screen.model';

/** Where this browser remembers that the app is on the home screen already. */
const KEPT = 'tc.on-home-screen';

/**
 * What the browser itself does to put the app on the home screen of a phone.
 * Most Android browsers can ask the person, once they have used the app for a
 * while; the others, and every iPhone, only do it from their own menu.
 */
@Injectable({ providedIn: 'root' })
export class HomeScreenService {
  private readonly prompt = signal<InstallPromptEvent | null>(null);
  private readonly kept = signal(storedFlag(KEPT));
  private readonly opened = isOnHomeScreen();

  /** Null on a computer, in the installed app, and in the browser that installed it. */
  readonly way = computed<HomeScreenWay | null>(() => {
    if (this.opened) return null;
    if (this.prompt()) return 'ask';
    if (isAppleTouch()) return 'apple';
    return isAndroid() && !this.kept() ? 'menu' : null;
  });

  /** Called once, when the app starts: the browser says only once that it can ask. */
  start(): void {
    addEventListener('beforeinstallprompt', (event) => {
      if (!isTouch()) return;
      // Instead of the browser's own banner.
      event.preventDefault();
      this.prompt.set(event as InstallPromptEvent);
      // It would not offer it with the app there: they took it off.
      this.keep(false);
    });
    addEventListener('appinstalled', () => {
      this.prompt.set(null);
      this.keep(true);
    });
  }

  /** The browser's own question, right after a tap. Resolves with whether they said yes. */
  async ask(): Promise<boolean> {
    const prompt = this.prompt();
    if (!prompt) return false;
    // Each one asks only once; the browser may bring another later.
    this.prompt.set(null);
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') this.keep(true);
    return outcome === 'accepted';
  }

  private keep(on: boolean): void {
    this.kept.set(on);
    storeFlag(KEPT, on);
  }
}
