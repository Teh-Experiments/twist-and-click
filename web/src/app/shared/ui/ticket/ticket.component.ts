import { Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../../core/language.service';
import { dayParts } from '../../dates.utils';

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
  private readonly language = inject(LanguageService);

  /** YYYY-MM-DD */
  readonly date = input.required<string>();
  readonly time = input<string | null>(null);

  protected readonly parts = computed(() => dayParts(this.date(), this.language.current()));
}
