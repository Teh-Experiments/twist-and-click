import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { DashboardSession } from '../../../../core/school.model';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import { UI } from '../../../../shared/ui.imports';
import { BalanceBarComponent } from '../../../../shared/ui/balance-bar/balance-bar.component';
import { MeterComponent } from '../../../../shared/ui/meter/meter.component';
import {
  SessionStatusInfo,
  comingText,
  sessionStatus,
} from '../../../../shared/sessions/session-status.utils';
import { ManagerHomeService } from '../manager-home.service';

/** A class that is over has no balance to fix. */
const FINISHED: SessionStatusInfo = {
  tone: 'muted',
  icon: 'iconoirCheckCircle',
  key: 'dashboard.finished',
};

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
  private readonly clock = inject(SchoolClockService);

  readonly session = input.required<DashboardSession>();
  /** The school's time zone, for the reporting deadline. */
  readonly timezone = input('UTC');

  /** Over and not cancelled: who came, and nothing left to fix. */
  protected readonly finished = computed(() => {
    const { status, ends_at } = this.session();
    return status === 'scheduled' && Date.parse(ends_at) <= this.clock.now();
  });
  protected readonly status = computed(() => {
    const s = this.session();
    return this.finished() ? FINISHED : sessionStatus(s, s.counts, true);
  });
  protected readonly coming = computed(() => comingText(this.session().counts));
  protected readonly tint = computed(() => disciplineTint(this.session().class.discipline));
  protected readonly quietLine = computed(() =>
    this.home.quietLine(this.session(), this.timezone()),
  );
}
