import { Injectable, computed, inject, signal } from '@angular/core';
import { HomeScreenService } from '../../core/home-screen.service';
import { SessionService } from '../../core/session.service';
import { DialogService } from '../dialog.service';
import { storeFlag, storedFlag } from '../stored-flag.utils';
import { InstallGuideComponent, InstallGuideData } from './install-guide/install-guide.component';

/** Where this device remembers that they don't want it suggested. */
const CLOSED = 'tc.install-offer';

/** "Install the app": what the menus and the suggestion on Home do on a phone. */
@Injectable({ providedIn: 'root' })
export class InstallAppService {
  private readonly homeScreen = inject(HomeScreenService);
  private readonly dialogs = inject(DialogService);
  private readonly demo = inject(SessionService).demo;
  private readonly closed = signal(storedFlag(CLOSED));
  private readonly quiet = signal(false);

  private asking = false;

  readonly way = this.homeScreen.way;
  /** Whether Home suggests it. Never in the public demo, where a visitor's school lasts hours. */
  readonly offered = computed(
    () => !!this.way() && !this.closed() && !this.quiet() && !this.demo(),
  );

  /**
   * After a no, and after the steps, only the menus keep it: whether they
   * followed the steps can't be known.
   */
  async install(): Promise<void> {
    const way = this.way();
    // A second tap comes while the browser is asking.
    if (!way || this.asking) return;
    this.asking = true;
    try {
      if (way !== 'ask')
        await this.dialogs.open<void, InstallGuideData>(InstallGuideComponent, { steps: way });
      if (way !== 'ask' || !(await this.homeScreen.ask())) this.later();
    } finally {
      this.asking = false;
    }
  }

  /** "Not now": the menus keep it, Home doesn't. */
  later(): void {
    storeFlag(CLOSED, true);
    this.closed.set(true);
  }

  /** They just said "Not now" to something else: not another suggestion in its place. */
  notThisVisit(): void {
    this.quiet.set(true);
  }
}
