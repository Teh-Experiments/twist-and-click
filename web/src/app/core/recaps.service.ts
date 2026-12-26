import { Injectable, computed, inject } from '@angular/core';
import { Recap } from './models/recap.model';
import { RecapsApiService } from './recaps-api.service';
import { SessionService } from './session.service';
import { ownAnswers, ownSignal } from './own.utils';

/**
 * The recap videos a student may watch, shared by the menu's "new" dot, the
 * Home card, the Recaps page and My absences. Opening the page marks them seen.
 */
@Injectable({ providedIn: 'root' })
export class RecapsService {
  private readonly api = inject(RecapsApiService);
  private readonly session = inject(SessionService);
  private readonly asking = ownAnswers();

  readonly recaps = ownSignal<Recap[]>([]);
  readonly loaded = ownSignal(false);
  readonly seenAt = ownSignal<string | null>(null);
  /** Days each one stays after its class; null when they have no last day. */
  readonly days = ownSignal<number | null>(null);

  /** Whether the school uses recaps at all. */
  readonly enabled = computed(() => !!this.session.school()?.recaps);

  /** Recaps added since the student last opened the page. */
  readonly fresh = computed(() => {
    const seen = this.seenAt();
    return this.recaps().filter(
      (r) => r.published_at && (!seen || Date.parse(r.published_at) > Date.parse(seen)),
    );
  });

  /** The recap of each class date, to link to it from a list of dates. */
  readonly bySession = computed(() => new Map(this.recaps().map((r) => [r.session_id, r.id])));

  async refresh(): Promise<void> {
    const mine = this.asking();
    const res = await this.api.list();
    if (!mine()) return;
    this.recaps.set(res.data);
    this.seenAt.set(res.seen_at);
    this.days.set(res.days);
    this.loaded.set(true);
  }

  /** For the menu dot and the links from other pages: never fails, and asks nothing when recaps are off. */
  async refreshQuietly(): Promise<void> {
    if (!this.enabled()) return;
    try {
      await this.refresh();
    } catch {
      // The dot and the links are hints.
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
