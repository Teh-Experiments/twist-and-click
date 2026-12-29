import { Component, inject, input } from '@angular/core';
import { NotifyService } from '../../../core/notify.service';
import { PushService } from '../../../core/push.service';
import { actionRunner } from '../../action-runner.utils';
import { DialogService } from '../../dialog.service';
import { UI } from '../../ui.imports';
import {
  InstallGuideComponent,
  InstallGuideData,
} from '../../install-app/install-guide/install-guide.component';

/**
 * Notifications in this browser: the button that turns them on, the way to
 * have them on an iPhone, or why they can't be. Whoever shows it loads
 * PushService first.
 */
@Component({
  selector: 'app-push-here',
  imports: [UI],
  host: { class: 'block' },
  templateUrl: './push-here.component.html',
  styleUrl: './push-here.component.scss',
})
export class PushHereComponent {
  protected readonly push = inject(PushService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);

  /** Says nothing once they are on, where that is not what the page is about. */
  readonly quiet = input(false);
  /** Only the button, where the page says the rest. */
  readonly bare = input(false);

  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;

  protected async turnOn(): Promise<void> {
    await this.action.run(async () => {
      const answer = await this.push.turnOn();
      if (answer === 'granted') this.notify.success('push.turnedOn');
      // Closed without an answer. When it was "no", the text beside the button changes.
      else if (answer === 'default') this.notify.info('push.dismissed');
    });
  }

  protected async turnOff(): Promise<void> {
    await this.action.run(() => this.push.turnOff(), 'push.turnedOff');
  }

  protected guide(): void {
    void this.dialogs.open<void, InstallGuideData>(InstallGuideComponent, {
      steps: 'apple',
      push: true,
    });
  }
}
