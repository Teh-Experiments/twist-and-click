import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventOccurrence } from '../../../../../shared/events/event-dates.utils';
import { kindInfo } from '../../../../../shared/events/event-kinds.config';
import { UI } from '../../../../../shared/ui.imports';

/** A day's school events in the student's list of the next days, beside their classes. */
@Component({
  selector: 'app-agenda-events',
  imports: [UI, RouterLink],
  host: { class: 'contents' },
  templateUrl: './agenda-events.component.html',
  styleUrl: './agenda-events.component.scss',
})
export class AgendaEventsComponent {
  readonly items = input.required<EventOccurrence[]>();
  protected readonly icon = (o: EventOccurrence) => kindInfo(o.event.kind).icon;
}
