import { Component, computed, inject, signal } from '@angular/core';
import { PushService } from '../../../core/push.service';
import { SessionService } from '../../../core/session.service';
import { storeFlag, storedFlag } from '../../stored-flag.utils';
import { UI } from '../../ui.imports';
import { PushHereComponent } from '../push-here/push-here.component';

/**
 * Suggests notifications once, on Home: until the person turns them on or
 * says "Not now", which is remembered on this device. On a computer, only to
 * those who have them on nowhere: the phone is what matters.
 */
@Component({
  selector: 'app-push-offer',
  imports: [UI, PushHereComponent],
  host: { class: 'block' },
  templateUrl: './push-offer.component.html',
  styleUrl: './push-offer.component.scss',
})
export class PushOfferComponent {
  private readonly push = inject(PushService);
  private readonly user = inject(SessionService).user;
  private readonly key = `tc.push-offer.${this.user()?.id}`;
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
  protected readonly text = computed(() => `push.offer.${this.user()?.role ?? 'student'}`);

  constructor() {
    // A hint: without an answer there is none.
    if (!this.closed() && this.possible()) void this.push.refresh().catch(() => undefined);
  }

  protected close(): void {
    storeFlag(this.key, true);
    this.closed.set(true);
  }
}
