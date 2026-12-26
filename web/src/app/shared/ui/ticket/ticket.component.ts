import { Component, input } from '@angular/core';

/**
 * An open spot drawn as a ticket: the day and time on a stub, a dashed tear
 * line, and the details and action beside it.
 */
@Component({
  selector: 'app-ticket',
  host: { class: 'bg-peach text-peach-ink relative flex items-stretch rounded-card' },
  templateUrl: './ticket.component.html',
  styleUrl: './ticket.component.scss',
})
export class TicketComponent {
  readonly weekday = input.required<string>();
  readonly day = input.required<string>();
  readonly time = input<string | null>(null);
}
