import { Injectable, computed, inject } from '@angular/core';
import { Recap } from './models/recap.model';
import { RecapsApiService } from './recaps-api.service';
import { SessionService } from './session.service';
import { isLater } from '../shared/dates.utils';
import { ownAnswers, ownSignal } from './own.utils';

/**
 * The recaps, videos and notes, a student may see, shared by the menu's "new" dot, the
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
  /** Days each video stays after its class; null when they have no last day, or there are none. */
  readonly days = ownSignal<number | null>(null);

  /** Whether to show the section: the school adds videos, or there are notes of the student's classes. */
  readonly enabled = computed(() => !!this.session.school()?.recaps || this.recaps().length > 0);

  /** Recaps added since the student last opened the page. */
  readonly fresh = computed(() => {
    const seen = this.seenAt();
    return this.recaps().filter((r) => r.published_at && (!seen || isLater(r.published_at, seen)));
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

  /** For the menu dot and the links from other pages: never fails. */
  async refreshQuietly(): Promise<void> {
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
