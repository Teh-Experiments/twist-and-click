import { Component, computed, inject, input, output } from '@angular/core';
import { LanguageService } from '../../../../core/language.service';
import { formatDate } from '../../../../shared/dates.utils';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { CalendarView, UPCOMING_DAYS } from '../student-calendar.service';

/**
 * The title over the dates on Home: the next two weeks, which its arrow
 * folds down to how many classes there are, or a month with its arrows.
 */
@Component({
  selector: 'app-agenda-header',
  imports: [UI],
  host: { class: 'flex min-h-9 flex-wrap items-center justify-between gap-x-2 ps-1' },
  templateUrl: './agenda-header.component.html',
  styleUrl: './agenda-header.component.scss',
})
export class AgendaHeaderComponent {
  private readonly language = inject(LanguageService);

  readonly view = input.required<CalendarView>();
  readonly folded = input(false);
  /** How many classes the next days have, for the folded line. */
  readonly classes = input(0);
  /** First day of the month shown. */
  readonly month = input.required<string>();
  readonly fold = output<void>();
  readonly showMonth = output<void>();
  readonly showUpcoming = output<void>();
  readonly move = output<number>();

  protected readonly days = UPCOMING_DAYS;
  protected readonly countKey = countKey;
  protected readonly monthLabel = computed(() =>
    formatDate(this.month(), this.language.current(), { month: 'long', year: 'numeric' }),
  );
}
