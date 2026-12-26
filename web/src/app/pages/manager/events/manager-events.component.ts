import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ManagerEventsService } from '../../../core/manager-events.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { EventCardComponent } from '../../../shared/events/event-card/event-card.component';
import { managerGroups } from '../../../shared/events/event-dates.utils';
import { UI } from '../../../shared/ui.imports';
import { loader } from '../../../shared/loader.utils';

/**
 * Events, for managers: socials, parties, workshops and the like, as cards
 * grouped into coming up, dates to be announced, drafts and past (folded).
 * A card opens the event's page, where it is edited.
 */
@Component({
  selector: 'app-manager-events',
  imports: [UI, RouterLink, EventCardComponent],
  templateUrl: './manager-events.component.html',
  styleUrl: './manager-events.component.scss',
})
export class ManagerEventsComponent {
  private readonly store = inject(ManagerEventsService);
  private readonly router = inject(Router);
  protected readonly today = inject(SchoolClockService).today;

  protected readonly events = this.store.events;
  /** Shown at once when the list is already there from another page. */
  protected readonly loaded = this.store.loaded;
  protected readonly opening = loader(
    () => true,
    () => this.store.load(),
  );
  /** The past events unfolded (?past=1), kept in the address for the way back. */
  readonly past = input<string>();
  protected readonly showPast = linkedSignal(() => this.past() === '1');
  protected readonly groups = computed(() => managerGroups(this.events()));
  protected readonly sections = computed(() => {
    const g = this.groups();
    return [
      { key: 'events.upcoming', items: g.upcoming },
      { key: 'events.tbaTitle', items: g.tba },
      { key: 'events.drafts', items: g.drafts },
    ].filter((s) => s.items.length);
  });

  protected togglePast(): void {
    this.showPast.update((open) => !open);
    void this.router.navigate([], {
      queryParams: { past: this.showPast() ? 1 : null },
      replaceUrl: true,
    });
  }
}
