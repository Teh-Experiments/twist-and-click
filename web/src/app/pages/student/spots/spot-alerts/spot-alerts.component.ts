import { Component, computed, inject } from '@angular/core';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SpotAlertChoice } from '../../../../core/school.model';
import { StudentApiService } from '../../../../core/student-api.service';
import { weekdayNames } from '../../../../shared/dates.utils';
import { UI } from '../../../../shared/ui.imports';
import { loader } from '../../../../shared/loader.utils';
import { NoticeWaysComponent } from '../../../../shared/notifications/notice-ways/notice-ways.component';
import { PushHereComponent } from '../../../../shared/notifications/push-here/push-here.component';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { PushService } from '../../../../core/push.service';
import { SavedSwitchComponent } from '../../../../shared/forms/saved-switch/saved-switch.component';

/**
 * "Tell me when a spot opens": one switch per class where the student could
 * cover a spot this term, or all at once. All off until the student turns one
 * on. And how they are told: by notification, which reaches them in time, or
 * by email.
 */
@Component({
  selector: 'app-spot-alerts',
  imports: [UI, SavedSwitchComponent, PushHereComponent, NoticeWaysComponent],
  templateUrl: './spot-alerts.component.html',
  styleUrl: './spot-alerts.component.scss',
})
export class SpotAlertsComponent {
  private readonly api = inject(StudentApiService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);

  protected readonly choices = loader(
    () => true,
    async () => (await this.api.spotAlerts()).data,
  );
  protected readonly push = inject(PushService);
  /** How they are told shows once it is known; the switches don't wait for it. */
  protected readonly pushAsked = loader(
    () => true,
    () => this.push.refresh(),
  );
  protected readonly allOn = computed(() => this.choices.value()?.every((c) => c.enabled) ?? false);
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;
  protected readonly weekdays = computed(() => weekdayNames(this.language.current(), 'short'));

  /** What the switch of one class saves. */
  protected saving(choice: SpotAlertChoice): (on: boolean) => Promise<void> {
    return async (enabled) => {
      await this.api.setSpotAlert(choice.class.id, enabled);
      this.choices.value.update((all) =>
        all?.map((c) => (c.class.id === choice.class.id ? { ...c, enabled } : c)),
      );
      if (enabled) this.notify.sent('spots.alertOn');
      else this.notify.success('spots.alertOff');
    };
  }

  /** Every class at once, or none when they all are on. */
  protected async flipAll(): Promise<void> {
    const on = !this.allOn();
    await this.action.run(async () => {
      this.choices.value.set((await this.api.setAllSpotAlerts(on)).data);
      if (on) this.notify.sent('spots.alertAllOn');
      else this.notify.success('spots.alertAllOff');
    });
  }
}
