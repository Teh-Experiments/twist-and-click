import { Component, computed, inject } from '@angular/core';
import { LanguageService } from '../../../core/language.service';
import { NotifyService } from '../../../core/notify.service';
import { BulletinBoardService } from '../../../core/bulletin-board.service';
import { PushService } from '../../../core/push.service';
import { NoticeChoice, NoticeGroup, PushDevice } from '../../../core/models/push.model';
import { SessionService } from '../../../core/session.service';
import { StudentPartnersService } from '../../../core/student-partners.service';
import { actionRunner } from '../../../shared/action-runner.utils';
import { formatInstant } from '../../../shared/dates.utils';
import { loader } from '../../../shared/loader.utils';
import { NoticeWaysComponent } from '../../../shared/notifications/notice-ways/notice-ways.component';
import { PushHereComponent } from '../../../shared/notifications/push-here/push-here.component';
import { UI } from '../../../shared/ui.imports';

/**
 * "Notifications", in the profile: on or off in this browser, every device
 * that has them on (to take off a phone they lost), a test, and how they want
 * each kind of news. When the school doesn't use them, only the emails they
 * can do without, if there are any.
 */
@Component({
  selector: 'app-notifications-card',
  imports: [UI, PushHereComponent, NoticeWaysComponent],
  templateUrl: './notifications-card.component.html',
  styleUrl: './notifications-card.component.scss',
})
export class NotificationsCardComponent {
  protected readonly push = inject(PushService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);
  private readonly partners = inject(StudentPartnersService);
  private readonly board = inject(BulletinBoardService);

  protected readonly asked = loader(
    () => true,
    () => this.push.refresh(),
  );
  protected readonly enabled = computed(() => this.push.status()?.enabled !== false);
  /** The kinds of news there is something to choose about. */
  protected readonly choices = computed<NoticeChoice[]>(() =>
    (this.push.status()?.choices ?? []).filter((c) => this.enabled() || c.can_be_off),
  );
  protected readonly devices = computed(() => this.push.status()?.devices ?? []);
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;

  /** News of partners only names what the school uses: students asking each other, and the board. */
  protected hint(group: NoticeGroup): string {
    if (group !== 'partner') return `push.groups.${group}Hint`;
    const bySchool = this.partners.canAsk() ? '' : 'BySchool';
    return `push.groups.partner${bySchool}${this.board.enabled() ? 'Board' : ''}Hint`;
  }

  protected since(device: PushDevice): string {
    const { added_at } = device;
    if (!added_at) return '';
    const zone = this.session.school()?.timezone ?? 'UTC';
    return formatInstant(added_at, this.language.current(), zone, { dateStyle: 'medium' });
  }

  protected async test(): Promise<void> {
    await this.action.run(async () => {
      if (await this.push.test()) this.notify.success('push.testSent');
      else this.notify.error(null, 'push.testFailed');
    });
  }

  protected async remove(device: PushDevice): Promise<void> {
    await this.action.run(() => this.push.remove(device.id), 'push.removed');
  }
}
