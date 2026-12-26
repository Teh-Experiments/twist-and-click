import { Injectable, inject } from '@angular/core';
import { EventsApiService } from './events-api.service';
import { SchoolEvent } from './models/event.model';
import { ownAnswers, ownSignal } from './own.utils';

/** How long the list is reused before it is asked for again. */
const MAX_AGE_MS = 60_000;

/**
 * Every school event, drafts included, as managers see them: shared by Home,
 * the calendar and the Events page, so moving between them does not load the
 * list again each time. Saving or deleting an event calls invalidate().
 */
@Injectable({ providedIn: 'root' })
export class ManagerEventsService {
  private readonly api = inject(EventsApiService);
  private readonly asking = ownAnswers();

  readonly events = ownSignal<SchoolEvent[]>([]);
  readonly loaded = ownSignal(false);
  private loadedAt = 0;
  private readonly pending = ownSignal<Promise<void> | null>(null);

  /** Loads the events, unless they were loaded less than a minute ago. */
  load(): Promise<void> {
    if (this.loaded() && Date.now() - this.loadedAt < MAX_AGE_MS) return Promise.resolve();
    const onItsWay = this.pending();
    if (onItsWay) return onItsWay;
    const mine = this.asking();
    const pending = this.api
      .all()
      .then((res) => {
        if (!mine()) return;
        this.events.set(res.data);
        this.loaded.set(true);
        this.loadedAt = Date.now();
      })
      .finally(() => {
        if (mine()) this.pending.set(null);
      });
    this.pending.set(pending);
    return pending;
  }

  /** An event changed: the next load asks the server. */
  invalidate(): void {
    this.loadedAt = 0;
  }
}
