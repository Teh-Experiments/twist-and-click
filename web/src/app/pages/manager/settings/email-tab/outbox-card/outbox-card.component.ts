import { Component, inject, signal } from '@angular/core';
import { LanguageService } from '../../../../../core/language.service';
import { NotifyService } from '../../../../../core/notify.service';
import { SystemApiService } from '../../../../../core/system-api.service';
import { OutboxList, OutboxStatus } from '../../../../../core/school.model';
import { relativeFrom } from '../../../../../shared/dates.utils';
import { countKey } from '../../../../../shared/labels.utils';
import { loader } from '../../../../../shared/loader.utils';
import { StatusTone } from '../../../../../shared/ui/status-badge/status-badge.component';
import { UI } from '../../../../../shared/ui.imports';

/** The filters above the list: everything, or one status. */
const FILTERS: (OutboxStatus | null)[] = [null, 'waiting', 'sent', 'failed', 'expired'];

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
  protected readonly filter = signal<OutboxStatus | null>(null);
  protected readonly outbox = loader(
    () => this.filter(),
    (status) => this.api.outbox(status ?? undefined),
    { keep: true },
  );
  protected readonly retrying = signal(false);

  async retry(): Promise<void> {
    this.retrying.set(true);
    try {
      const { retried } = await this.api.retryOutbox();
      if (retried) {
        this.notify.success(countKey('settings.outbox.retried', retried), { n: retried });
      } else {
        this.notify.success('settings.outbox.trying');
      }
      await this.outbox.reload();
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.retrying.set(false);
    }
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
