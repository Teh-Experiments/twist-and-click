import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { ActivityOutcome } from '../../../../core/models/progress.model';
import { MyClassDate } from '../../../../core/models/student-classes.model';
import { RecapsService } from '../../../../core/recaps.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { formatDate, fromIsoDate } from '../../../../shared/dates.utils';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import { PartnerLineComponent } from '../../../../shared/partners/partner-line/partner-line.component';
import { StatusTone } from '../../../../shared/ui/status-badge/status-badge.component';
import { UI } from '../../../../shared/ui.imports';
import { UsualTimesComponent } from '../../../../shared/usual-times/usual-times.component';
import { SessionActionsComponent } from '../../session-actions/session-actions.component';

/** How many dates to come show before "see all". */
const UPCOMING = 4;

/** Only the latest dates held show: older recap videos are in their own section. */
const HELD = 5;

/** A class missed is a plain fact, not a fault: only a late notice or none stands out. */
const OUTCOMES: Record<ActivityOutcome, { tone: StatusTone; icon: string }> = {
  danced: { tone: 'success', icon: 'iconoirCheck' },
  notice: { tone: 'muted', icon: 'iconoirCalendarXmark' },
  late: { tone: 'warning', icon: 'iconoirClock' },
  no_show: { tone: 'warning', icon: 'iconoirCalendarXmark' },
};

/**
 * The dates of one class in a term: those to come, each with "I can't come",
 * and the last few held, the latest first, with how each went and its recap video.
 */
@Component({
  selector: 'app-class-dates',
  imports: [UI, RouterLink, PartnerLineComponent, SessionActionsComponent, UsualTimesComponent],
  host: { class: 'block' },
  templateUrl: './class-dates.component.html',
  styleUrl: './class-dates.component.scss',
})
export class ClassDatesComponent {
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  protected readonly today = this.clock.today;
  protected readonly recaps = inject(RecapsService).bySession;

  readonly sessions = input.required<MyClassDate[]>();
  readonly busy = input(false);
  readonly absenceMax = input<number | null>(null);
  readonly report = output<MyClassDate>();
  readonly withdraw = output<MyClassDate>();

  protected readonly outcomes = OUTCOMES;
  /** Whether every date to come shows, not just the first few. */
  protected readonly all = signal(false);

  protected readonly groups = computed(() => {
    const lang = this.language.current();
    const rows = this.sessions().map((s) => ({
      s,
      tint: disciplineTint(s.class.discipline),
      weekday: formatDate(s.date, lang, { weekday: 'short' }).replace('.', ''),
      day: String(fromIsoDate(s.date).getDate()),
      label: formatDate(s.date, lang, { weekday: 'long', day: 'numeric', month: 'long' }),
    }));
    const over = (s: MyClassDate) => Date.parse(s.ends_at) <= this.clock.now();
    const upcoming = rows.filter((r) => !over(r.s));
    const held = rows.filter((r) => over(r.s));
    return [
      {
        key: 'upcoming',
        rows: this.all() ? upcoming : upcoming.slice(0, UPCOMING),
        total: upcoming.length,
        long: upcoming.length > UPCOMING,
      },
      { key: 'held', rows: held.slice(-HELD).reverse(), total: held.length, long: false },
    ].filter((g) => g.rows.length);
  });
}
