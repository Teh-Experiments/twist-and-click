import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventOccurrence } from '../../../../shared/events/event-dates.utils';
import { kindInfo } from '../../../../shared/events/event-kinds.config';
import { UI } from '../../../../shared/ui.imports';

/** A day's events in the manager's calendar, each a link to the event's page. */
@Component({
  selector: 'app-calendar-events',
  imports: [UI, RouterLink],
  host: { class: 'contents' },
  templateUrl: './calendar-events.component.html',
  styleUrl: './calendar-events.component.scss',
})
export class CalendarEventsComponent {
  readonly items = input.required<EventOccurrence[]>();
  protected readonly icon = (o: EventOccurrence) => kindInfo(o.event.kind).icon;
}
