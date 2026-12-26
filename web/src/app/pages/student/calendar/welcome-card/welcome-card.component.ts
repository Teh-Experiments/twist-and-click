import { Component, computed, inject, signal } from '@angular/core';
import { SessionService } from '../../../../core/session.service';
import { storeFlag, storedFlag } from '../../../../shared/stored-flag.utils';
import { PushOfferComponent } from '../../../../shared/notifications/push-offer/push-offer.component';
import { UI } from '../../../../shared/ui.imports';

/**
 * What the app expects of a student, on Home during their first weeks with
 * an account and until they close it: nothing to confirm, say when they
 * can't come, and where the rest is. Closing it is remembered on this device.
 * Whoever has read it is offered notifications in its place.
 */
@Component({
  selector: 'app-welcome-card',
  imports: [UI, PushOfferComponent],
  host: { class: 'block' },
  templateUrl: './welcome-card.component.html',
  styleUrl: './welcome-card.component.scss',
})
export class WelcomeCardComponent {
  private readonly user = inject(SessionService).user;
  private readonly key = `tc.welcome.${this.user()?.id}`;
  private readonly closed = signal(storedFlag(this.key));

  protected readonly shown = computed(() => !!this.user()?.is_new && !this.closed());
  protected readonly tips = [
    { icon: 'iconoirCheckCircle', text: 'welcome.nothing' },
    { icon: 'iconoirCalendarXmark', text: 'welcome.absence' },
    { icon: 'iconoirCalendarPlus', text: 'welcome.calendar' },
  ];

  protected close(): void {
    storeFlag(this.key, true);
    this.closed.set(true);
  }
}
