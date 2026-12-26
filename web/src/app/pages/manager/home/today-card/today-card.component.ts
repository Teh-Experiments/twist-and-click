import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardSession } from '../../../../core/school.model';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { BalanceBarComponent } from '../../../../shared/ui/balance-bar/balance-bar.component';
import { MeterComponent } from '../../../../shared/ui/meter/meter.component';
import { comingFromClass, sessionStatus } from '../../../../shared/sessions/session-status.utils';
import { ManagerHomeService } from '../manager-home.service';

/**
 * One of today's classes on the manager's Today, tinted by its discipline:
 * who is coming, the leader/follower balance, who covers an open spot, and
 * the quiet detail (absences, deadline) on its last line.
 */
@Component({
  selector: 'app-today-card',
  imports: [UI, RouterLink, BalanceBarComponent, MeterComponent],
  templateUrl: './today-card.component.html',
  styleUrl: './today-card.component.scss',
})
export class TodayCardComponent {
  private readonly home = inject(ManagerHomeService);

  readonly session = input.required<DashboardSession>();
  /** The school's time zone, for the reporting deadline. */
  readonly timezone = input('UTC');

  protected readonly status = sessionStatus;
  protected readonly countKey = countKey;
  protected readonly coming = (s: DashboardSession) => comingFromClass(s.counts);
  protected readonly tint = computed(() => disciplineTint(this.session().class.discipline));
  protected readonly quietLine = computed(() =>
    this.home.quietLine(this.session(), this.timezone()),
  );
}
