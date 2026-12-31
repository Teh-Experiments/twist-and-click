import { Component, inject } from '@angular/core';
import { actionRunner } from '../../../../../shared/action-runner.utils';
import { LanguageService } from '../../../../../core/language.service';
import { NotifyService } from '../../../../../core/notify.service';
import { SystemApiService } from '../../../../../core/system-api.service';
import { OutboxList, OutboxStatus } from '../../../../../core/school.model';
import { relativeFrom } from '../../../../../shared/dates.utils';
import { countKey } from '../../../../../shared/labels.utils';
import { loader } from '../../../../../shared/loader.utils';
import { StatusTone } from '../../../../../shared/ui/status-badge/status-badge.component';
import { UI } from '../../../../../shared/ui.imports';
import { addressFilter, oneOf } from '../../../../../shared/address-filter.utils';

/** The filters above the list: everything, or one status. */
const STATUSES: readonly OutboxStatus[] = ['waiting', 'sent', 'failed', 'expired'];
const FILTERS: readonly (OutboxStatus | null)[] = [null, ...STATUSES];

const TONES: Record<OutboxStatus, StatusTone> = {
  waiting: 'accent',
  sent: 'success',
  failed: 'danger',
  expired: 'muted',
};

/**
 * Settings > Email: the outbox. Emails to many people wait here and leave a
 * few at a time, under the school's limits. Shows what waits, what was sent and
 * what failed (with the mail server's answer), and tries failed ones again.
 * Says so when it is paused because the provider's own limit is reached.
 */
@Component({
  selector: 'app-outbox-card',
  imports: [UI],
  templateUrl: './outbox-card.component.html',
  styleUrl: './outbox-card.component.scss',
})
export class OutboxCardComponent {
  private readonly api = inject(SystemApiService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);

  protected readonly filters = FILTERS;
  protected readonly filter = addressFilter('outbox', oneOf(STATUSES, null));
  protected readonly outbox = loader(
    () => this.filter(),
    (status) => this.api.outbox(status ?? undefined),
    { keep: true },
  );
  protected readonly action = actionRunner(() => this.outbox.reload());

  /** An email has just been sent from elsewhere on the page. */
  reload(): Promise<void> {
    return this.outbox.reload();
  }

  async retry(): Promise<void> {
    await this.action.run(async () => {
      const { retried } = await this.api.retryOutbox();
      if (retried) {
        this.notify.success(countKey('settings.outbox.retried', retried), { n: retried });
      } else {
        this.notify.success('settings.outbox.trying');
      }
    });
  }

  /** How many of a status, for its filter button; null for "all". */
  protected count(o: OutboxList, status: OutboxStatus | null): number | null {
    if (status === null) return null;
    return status === 'sent' ? o.counts.sent_today : o.counts[status];
  }

  protected tone(status: OutboxStatus): StatusTone {
    return TONES[status];
  }

  protected ago(iso: string): string {
    return relativeFrom(iso, this.language.current());
  }
}
