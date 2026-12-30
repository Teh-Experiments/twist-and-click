import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { DashboardSession } from '../../../../core/school.model';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import { formatInstant } from '../../../../shared/dates.utils';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { BalanceBarComponent } from '../../../../shared/ui/balance-bar/balance-bar.component';
import { MeterComponent } from '../../../../shared/ui/meter/meter.component';
import {
  FINISHED,
  comingText,
  isFinished,
  sessionStatus,
} from '../../../../shared/sessions/session-status.utils';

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
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);

  readonly session = input.required<DashboardSession>();

  /** Over and not cancelled: who came, and nothing left to fix. */
  protected readonly finished = computed(() => isFinished(this.session(), this.clock.now()));
  protected readonly status = computed(() => {
    const s = this.session();
    return this.finished() ? FINISHED : sessionStatus(s, s.counts, true);
  });
  protected readonly coming = computed(() => comingText(this.session().counts));
  protected readonly tint = computed(() => disciplineTint(this.session().class.discipline));

  /** Absences, late notices and whether students can still report in time. */
  protected readonly quietLine = computed(() => {
    const s = this.session();
    const t = (key: string, params?: object) => this.translate.instant(key, params) as string;
    const { total, late } = s.counts.absent;
    const time = formatInstant(s.deadline, this.language.current(), this.clock.timezone(), {
      hour: '2-digit',
      minute: '2-digit',
    });
    const open = Date.parse(s.deadline) > this.clock.now();
    return [
      total ? t(countKey('dashboard.absences', total), { n: total }) : t('dashboard.noAbsences'),
      ...(late ? [t('dashboard.lateCount', { n: late })] : []),
      open ? t('dashboard.deadlineOpen', { time }) : t('dashboard.deadlineClosed'),
    ].join(' · ');
  });
}
