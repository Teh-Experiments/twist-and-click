import { Injectable, computed, inject } from '@angular/core';
import { Notice } from './models/notice.model';
import { NoticesApiService } from './notices-api.service';
import { isLater } from '../shared/dates.utils';
import { ownAnswers, ownSignal } from './own.utils';

/** What the person was told in the last month, shared by the bell's dot and the Notices page. */
@Injectable({ providedIn: 'root' })
export class NoticesService {
  private readonly api = inject(NoticesApiService);
  private readonly asking = ownAnswers();

  readonly notices = ownSignal<Notice[]>([]);
  readonly loaded = ownSignal(false);
  private readonly seenAt = ownSignal<string | null>(null);

  /** The ones that came since they last opened the list. */
  readonly fresh = computed(() => {
    const seen = this.seenAt();
    return this.notices().filter((n) => !seen || isLater(n.at, seen));
  });

  async refresh(): Promise<void> {
    const mine = this.asking();
    const { data, seen_at } = await this.api.list();
    if (!mine()) return;
    this.notices.set(data);
    this.seenAt.set(seen_at);
    this.loaded.set(true);
  }

  /** For the dot: never fails. */
  async refreshQuietly(): Promise<void> {
    try {
      await this.refresh();
    } catch {
      // The dot is a hint.
    }
  }

  async markSeen(): Promise<void> {
    const mine = this.asking();
    try {
      const { seen_at } = await this.api.seen();
      if (mine()) this.seenAt.set(seen_at);
    } catch {
      // Only the dot stays.
    }
  }
}
