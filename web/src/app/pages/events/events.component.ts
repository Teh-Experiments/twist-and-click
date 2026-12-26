import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { EventKind } from '../../core/models/event.model';
import { SchoolClockService } from '../../core/school-clock.service';
import { SchoolEventsService } from '../../core/school-events.service';
import { SessionService } from '../../core/session.service';
import { EventCardComponent } from '../../shared/events/event-card/event-card.component';
import { studentGroups } from '../../shared/events/event-dates.utils';
import { EVENT_KINDS } from '../../shared/events/event-kinds.config';
import { UI } from '../../shared/ui.imports';
import { loader } from '../../shared/loader.utils';

/**
 * Events, for students and teachers: what is coming up by date, then events
 * whose dates are still to be announced, then those that ended in the last
 * 30 days (folded). Chips filter by kind once there are two kinds or more.
 * Both live in the address (?kind=, past), so the way back from an event finds
 * them. Opening the page takes the "new" dot off the menu.
 */
@Component({
  selector: 'app-events-page',
  imports: [UI, EventCardComponent],
  templateUrl: './events.component.html',
  styleUrl: './events.component.scss',
})
export class EventsComponent {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  protected readonly language = inject(LanguageService);
  protected readonly store = inject(SchoolEventsService);
  protected readonly today = inject(SchoolClockService).today;

  protected readonly base = computed(() => `/${this.session.user()?.role ?? 'student'}/events`);
  readonly kind = input<string>();
  readonly past = input<string>();
  protected readonly filter = linkedSignal<EventKind | null>(
    () => EVENT_KINDS.find((k) => k.kind === this.kind())?.kind ?? null,
  );
  protected readonly showPast = linkedSignal(() => this.past() === '1');
  /** Ids that were new when the page opened, so their mark stays while it is open. */
  private readonly freshIds = signal<Set<number>>(new Set());

  protected readonly opening = loader(
    () => true,
    async () => {
      await this.store.refresh();
      this.freshIds.set(new Set(this.store.fresh().map((e) => e.id)));
      if (this.store.fresh().length) await this.store.markSeen();
    },
  );

  protected readonly kinds = computed(() => {
    const present = new Set(this.store.events().map((e) => e.kind));
    return EVENT_KINDS.filter((k) => present.has(k.kind));
  });
  protected readonly groups = computed(() => {
    const kind = this.filter();
    return studentGroups(this.store.events().filter((e) => !kind || e.kind === kind));
  });
  protected readonly empty = computed(() => {
    const g = this.groups();
    return !g.upcoming.length && !g.tba.length && !g.past.length;
  });

  /** Nothing ahead, only events that are over, which are folded: said in words. */
  protected readonly onlyPast = computed(() => {
    const g = this.groups();
    return !g.upcoming.length && !g.tba.length && g.past.length > 0;
  });

  protected isFresh(id: number): boolean {
    return this.freshIds().has(id);
  }

  protected toggle(kind: EventKind): void {
    this.filter.update((k) => (k === kind ? null : kind));
    this.writeAddress();
  }

  protected togglePast(): void {
    this.showPast.update((open) => !open);
    this.writeAddress();
  }

  private writeAddress(): void {
    void this.router.navigate([], {
      queryParams: { kind: this.filter(), past: this.showPast() ? 1 : null },
      replaceUrl: true,
    });
  }
}
