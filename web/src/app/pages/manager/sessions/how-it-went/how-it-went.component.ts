import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { SessionDetail } from '../../../../core/school.model';
import { UI } from '../../../../shared/ui.imports';
import { LineChartComponent } from '../../../../shared/ui/line-chart/line-chart.component';
import { StatsService } from '../../stats/stats.service';
import { SessionOutcome } from './session-outcome.utils';
import { countKey } from '../../../../shared/labels.utils';

/**
 * After a class date: how it went (attendance, absences, the balance that
 * came, open spots) against the term's other dates, whose points open them.
 */
@Component({
  selector: 'app-how-it-went',
  imports: [UI, RouterLink, LineChartComponent],
  templateUrl: './how-it-went.component.html',
  styleUrl: './how-it-went.component.scss',
})
export class HowItWentComponent {
  protected readonly countKey = countKey;
  private readonly stats = inject(StatsService);
  protected readonly lang = inject(LanguageService).current;

  readonly session = input.required<SessionDetail>();
  readonly outcome = input.required<SessionOutcome>();

  /** Another date of the term, picked on the chart. */
  readonly pick = output<number>();

  protected pct(v: number | null): string {
    return this.stats.pct(v);
  }
}
