import { Component, inject, input, output, viewChild } from '@angular/core';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { disabled, email, form, max, min, required } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { NotifyService } from '../../../../core/notify.service';
import { SessionService } from '../../../../core/session.service';
import { SystemApiService } from '../../../../core/system-api.service';
import { SystemInfo } from '../../../../core/school.model';
import { FORM } from '../../../../shared/form.imports';
import { sendFormOrNotify } from '../../../../shared/forms/form-errors.utils';
import { resetToSaved } from '../../../../shared/forms/keep-typed.utils';
import { UI } from '../../../../shared/ui.imports';
import { unsavedForm } from '../unsaved-form.utils';
import { OutboxCardComponent } from './outbox-card/outbox-card.component';
import { SuggestedLimit } from './suggested-limits/mail-providers.config';
import { SuggestedLimitsComponent } from './suggested-limits/suggested-limits.component';

/** The email account as the form shows it: blanks instead of nulls, no password. */
function accountForm(system: SystemInfo) {
  const a = system.mail.account;
  return {
    mail_host: a.mail_host ?? '',
    mail_port: (a.mail_port ?? 587) as number | null,
    mail_username: a.mail_username ?? '',
    mail_password: '',
    mail_from_address: a.mail_from_address ?? '',
    mail_from_name: a.mail_from_name ?? '',
    mail_hourly_limit: a.mail_hourly_limit as number | null,
    mail_daily_limit: a.mail_daily_limit ?? null,
    current_password: '',
  };
}

/** A typed value, or null when left blank. */
const orNull = (v: string) => v.trim() || null;

/**
 * Settings > Email: the account the school sends its emails from, a test
 * email to check it, and the outbox. The password is only sent when changed.
 */
@Component({
  selector: 'app-email-tab',
  imports: [UI, FORM, OutboxCardComponent, SuggestedLimitsComponent],
  templateUrl: './email-tab.component.html',
  styleUrl: './email-tab.component.scss',
})
export class EmailTabComponent {
  private readonly api = inject(SystemApiService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);

  protected readonly session = inject(SessionService);

  readonly system = input.required<SystemInfo>();
  /** Whether the tab is on screen: the outbox is asked for each time it opens. */
  readonly open = input.required<boolean>();
  readonly saved = output<SystemInfo>();

  /** The test email goes through the outbox, whose list is below. */
  private readonly outbox = viewChild(OutboxCardComponent);
  protected readonly action = actionRunner(() => this.outbox()?.reload());

  private readonly model = unsavedForm(this.system, accountForm);
  protected readonly form = form(
    this.model,
    (p) => {
      disabled(p, () => this.session.demo());
      email(p.mail_from_address);
      required(p.mail_hourly_limit);
      required(p.current_password);
      min(p.mail_hourly_limit, 10);
      max(p.mail_hourly_limit, 5000);
      min(p.mail_daily_limit, 20);
      max(p.mail_daily_limit, 50000);
    },
    {
      submission: {
        action: (f) =>
          sendFormOrNotify(f, this.notify, async () => {
            const v = this.model();
            const system = await this.api.saveMail({
              mail_host: orNull(v.mail_host),
              mail_port: v.mail_port,
              mail_username: orNull(v.mail_username),
              mail_password: v.mail_password || null,
              mail_from_address: orNull(v.mail_from_address),
              mail_from_name: orNull(v.mail_from_name),
              mail_hourly_limit: v.mail_hourly_limit ?? 100,
              mail_daily_limit: v.mail_daily_limit,
              current_password: v.current_password,
            });
            resetToSaved(f, v, accountForm(system));
            this.saved.emit(system);
            // Whether people can be told by email is said in many windows.
            void this.session.refreshSchool();
            this.notify.success('common.saved');
          }),
      },
    },
  );

  /** A suggested limit goes in its field, to be saved like anything typed. */
  protected useLimit(limit: SuggestedLimit): void {
    const field = limit.per === 'day' ? this.form.mail_daily_limit : this.form.mail_hourly_limit;
    field().value.set(limit.emails);
    field().markAsDirty();
  }

  async testEmail(): Promise<void> {
    await this.action.run(
      () => this.api.sendTestEmail(),
      (res) => this.translate.instant('settings.system.testSent', { to: res.sent_to }) as string,
    );
  }
}
