import { Injectable, computed, inject } from '@angular/core';
import { EventsApiService } from './events-api.service';
import { SchoolEvent } from './models/event.model';
import { isLater } from '../shared/dates.utils';
import { ownAnswers, ownSignal } from './own.utils';

/**
 * The school's events as a student or teacher sees them, shared by the menu's
 * "new" dot, the Home card, the Events page and the profile's switch.
 * Loaded when those open; opening the Events page marks them seen.
 */
@Injectable({ providedIn: 'root' })
export class SchoolEventsService {
  private readonly api = inject(EventsApiService);
  private readonly asking = ownAnswers();

  readonly events = ownSignal<SchoolEvent[]>([]);
  readonly loaded = ownSignal(false);
  readonly seenAt = ownSignal<string | null>(null);
  readonly calendar = ownSignal(true);

  /** Events published since the reader last opened the Events page. */
  readonly fresh = computed(() => {
    const seen = this.seenAt();
    return this.events().filter(
      (e) =>
        e.state === 'published' &&
        !e.past &&
        e.published_at &&
        (!seen || isLater(e.published_at, seen)),
    );
  });

  /** Loads the events; a failure keeps what was there (the pages show their own errors). */
  async refresh(): Promise<void> {
    const mine = this.asking();
    const res = await this.api.list();
    if (!mine()) return;
    this.events.set(res.data);
    this.seenAt.set(res.seen_at);
    this.calendar.set(res.calendar);
    this.loaded.set(true);
  }

  /** For the menu dot: never fails. */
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

  async setCalendar(on: boolean): Promise<void> {
    const mine = this.asking();
    const { calendar } = await this.api.preferences({ calendar: on });
    if (mine()) this.calendar.set(calendar);
  }
}
