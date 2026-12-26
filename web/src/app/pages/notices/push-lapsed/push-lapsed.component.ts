import { Component, computed, inject, linkedSignal } from '@angular/core';
import { PushService } from '../../../core/push.service';
import { PushHereComponent } from '../../../shared/notifications/push-here/push-here.component';
import { UI } from '../../../shared/ui.imports';

/**
 * On top of Notices, where the crossed-out bell leads: why notifications are
 * off in this browser, with the button that turns them on again.
 */
@Component({
  selector: 'app-push-lapsed',
  host: { class: 'block' },
  imports: [UI, PushHereComponent],
  templateUrl: './push-lapsed.component.html',
  styleUrl: './push-lapsed.component.scss',
})
export class PushLapsedComponent {
  protected readonly push = inject(PushService);

  private readonly told = linkedSignal<boolean, boolean>({
    source: this.push.lapsed,
    computation: (lapsed, before) => lapsed || !!before?.value,
  });
  /** It stays when the browser has just said no, to say how to undo that. */
  protected readonly shown = computed(
    () => this.told() && (this.push.lapsed() || this.push.here() === 'blocked'),
  );
}
