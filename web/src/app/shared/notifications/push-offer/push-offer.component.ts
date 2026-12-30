import { Component, computed, inject, signal } from '@angular/core';
import { PushService } from '../../../core/push.service';
import { SessionService } from '../../../core/session.service';
import { storeFlag, storedFlag } from '../../stored-flag.utils';
import { installKey } from '../../../core/install-key.utils';
import { UI } from '../../ui.imports';
import { InstallAppService } from '../../install-app/install-app.service';
import { InstallOfferComponent } from '../../install-app/install-offer/install-offer.component';
import { PushHereComponent } from '../push-here/push-here.component';

/**
 * Suggests notifications once, on Home: until the person turns them on or
 * says "Not now", which is remembered on this device. On a computer, only to
 * those who have them on nowhere: the phone is what matters. On a phone with
 * nothing to say about them, it suggests installing the app instead.
 */
@Component({
  selector: 'app-push-offer',
  imports: [UI, PushHereComponent, InstallOfferComponent],
  host: { class: 'block' },
  templateUrl: './push-offer.component.html',
  styleUrl: './push-offer.component.scss',
})
export class PushOfferComponent {
  private readonly push = inject(PushService);
  protected readonly install = inject(InstallAppService);
  private readonly user = inject(SessionService).user;
  private readonly key = installKey(`push-offer.${this.user()?.id}`);
  private readonly closed = signal(storedFlag(this.key));
  private readonly phone = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;

  /** They can be on here, after a tap or two, and are not. */
  private readonly possible = computed(() => ['off', 'install'].includes(this.push.here()));
  protected readonly shown = computed(() => {
    const status = this.push.status();
    if (!status?.enabled || !this.push.known() || this.closed() || !this.possible()) return false;
    // Then the bell says it.
    if (this.push.lapsed()) return false;
    return this.phone || !status.devices.length;
  });
  /** Settled as the page opens, so that one suggestion never takes the place of another. */
  protected readonly installNext = signal(false);
  protected readonly text = computed(() => `push.offer.${this.user()?.role ?? 'student'}`);

  constructor() {
    // A hint: without an answer there is none.
    if (!this.closed() && this.possible())
      void this.push
        .refresh()
        .then(() => this.installNext.set(!this.shown()))
        .catch(() => undefined);
    // On an iPhone, "Not now" was already to putting the app on the home screen.
    else this.installNext.set(this.push.here() !== 'install');
  }

  protected close(): void {
    storeFlag(this.key, true);
    this.closed.set(true);
    this.install.notThisVisit();
  }
}
