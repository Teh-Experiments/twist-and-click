import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../core/language.service';
import { SchoolEvent } from '../../../core/models/event.model';
import { formatDate, fromIsoDate } from '../../dates.utils';
import { UI } from '../../ui.imports';
import { nextDates } from '../event-dates.utils';
import { kindInfo } from '../event-kinds.config';

/**
 * "Next events": the next three event dates in the coming 30 days, each a
 * link to its event, and a link to all of them. Draws nothing when none is
 * coming, so Home and Today stay short.
 */
@Component({
  selector: 'app-next-events',
  imports: [UI, RouterLink],
  templateUrl: './next-events.component.html',
  styleUrl: './next-events.component.scss',
})
export class NextEventsComponent {
  private readonly language = inject(LanguageService);

  readonly events = input.required<SchoolEvent[]>();
  readonly today = input.required<string>();
  /** The Events page; each event's page is under it. */
  readonly link = input.required<string>();

  protected readonly items = computed(() => {
    const lang = this.language.current();
    return nextDates(this.events(), this.today()).map((o) => ({
      ...o,
      icon: kindInfo(o.event.kind).icon,
      weekday: formatDate(o.date.starts_on, lang, { weekday: 'short' }).replace('.', ''),
      day: String(fromIsoDate(o.date.starts_on).getDate()),
      // The time and place, or the month when it has neither.
      detail:
        [o.date.starts_at, o.event.room?.name ?? o.event.venue].filter(Boolean).join(' · ') ||
        formatDate(o.date.starts_on, lang, { month: 'long' }),
    }));
  });
}
