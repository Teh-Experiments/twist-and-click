import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { SchoolEventsService } from '../../../../core/school-events.service';
import { StudentCalendar } from '../../../../core/school.model';
import { StudentApiService } from '../../../../core/student-api.service';
import { addDays, formatDate } from '../../../../shared/dates.utils';
import { Colourable, disciplineTint } from '../../../../shared/discipline-colour.utils';
import { occurrences } from '../../../../shared/events/event-dates.utils';
import { keepFocus } from '../../../../shared/keep-focus.utils';
import { countKey } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { PartnerLineComponent } from '../../../../shared/partners/partner-line/partner-line.component';
import { hasEnded } from '../../../../shared/sessions/session-status.utils';
import { storeFlag, storedFlag } from '../../../../shared/stored-flag.utils';
import { UI } from '../../../../shared/ui.imports';
import { UsualTimesComponent } from '../../../../shared/usual-times/usual-times.component';
import { SessionActionsComponent } from '../../session-actions/session-actions.component';
import { SessionActions } from '../../session-actions/session-actions.utils';
import { AgendaEventsComponent } from './agenda-events/agenda-events.component';
import { UPCOMING_DAYS, agendaDays, firstOfMonth, shiftMonth } from './agenda.utils';

/** Whether they folded the next two weeks, on this device. */
const FOLDED = 'home.agenda-folded';

/**
 * The student's dates on Home, with the school's events and holidays among
 * them: the next two weeks, which the title folds down to how many classes
 * there are (this device remembers it), or a whole month with its arrows.
 */
@Component({
  selector: 'app-agenda',
  imports: [
    UI,
    RouterLink,
    AgendaEventsComponent,
    PartnerLineComponent,
    SessionActionsComponent,
    UsualTimesComponent,
  ],
  host: { class: 'block' },
  templateUrl: './agenda.component.html',
  styleUrl: './agenda.component.scss',
})
export class AgendaComponent {
  private readonly api = inject(StudentApiService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  private readonly events = inject(SchoolEventsService);

  /** The dates from today on, for the next two weeks. */
  readonly ahead = input.required<StudentCalendar>();
  /** The class at the top of Home, which has its buttons there. */
  readonly nextId = input<number>();
  /** The school's limit of absences per term, when it has one. */
  readonly absenceMax = input<number | null>(null);
  readonly actions = input.required<SessionActions>();

  protected readonly countKey = countKey;
  protected readonly upcomingDays = UPCOMING_DAYS;
  protected readonly today = this.clock.today;
  protected readonly folded = signal(storedFlag(FOLDED));
  /** First day of the month shown; null for the next two weeks. */
  protected readonly month = signal<string | null>(null);
  protected readonly monthLabel = computed(() =>
    formatDate(this.month() ?? this.today(), this.language.current(), {
      month: 'long',
      year: 'numeric',
    }),
  );
  protected readonly monthDates = loader(
    this.month,
    async (month) => (month ? this.api.sessions(month, addDays(shiftMonth(month, 1), -1)) : null),
    { whenBack: true },
  );

  /** The days to draw; undefined until a month has loaded. */
  protected readonly days = computed(() => {
    const [month, today] = [this.month(), this.today()];
    const dates = month ? this.monthDates.value() : this.ahead();
    if (!dates) return undefined;
    const from = month ?? today;
    const to = month ? addDays(shiftMonth(month, 1), -1) : addDays(today, UPCOMING_DAYS - 1);
    // What is over is not among the next classes; the month keeps it.
    const sessions = month ? dates.data : dates.data.filter((s) => !hasEnded(s, this.clock.now()));
    const events = occurrences(this.events.events(), from, to);
    return agendaDays(sessions, dates.holidays, events, from, to);
  });
  /** How many classes will be held on those days. */
  protected readonly classes = computed(
    () =>
      (this.days() ?? []).flatMap((d) => d.sessions).filter((s) => s.status !== 'cancelled').length,
  );

  /** The month on screen again, after a change; the next two weeks come from Home. */
  async reload(): Promise<void> {
    await this.monthDates.reload();
  }

  protected toggleFold(): void {
    this.folded.update((f) => !f);
    storeFlag(FOLDED, this.folded());
  }

  /** The button goes with the change: the keyboard goes to the ones in its place. */
  protected show(month: string | null): void {
    void keepFocus(async () => this.month.set(month), true);
  }
  protected showMonth(): void {
    this.show(firstOfMonth(this.today()));
  }
  protected move(months: number): void {
    this.month.update((month) => month && shiftMonth(month, months));
  }

  /** The colour of a class's discipline, for its date. */
  protected tint(s: { class: { discipline: Colourable } }): string {
    return disciplineTint(s.class.discipline);
  }
}
