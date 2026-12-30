import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../core/language.service';
import { StudentApiService } from '../../../core/student-api.service';
import { AvailableSpot, Enrolment, StudentSession } from '../../../core/school.model';
import { SessionService } from '../../../core/session.service';
import { StudentPartnersService } from '../../../core/student-partners.service';
import { AbsenceList } from '../../../core/models/absences.model';
import { StudentSpotsService } from '../../../core/student-spots.service';
import { addDays, formatDate, fromIsoDate } from '../../../shared/dates.utils';
import { NextClassComponent } from './next-class/next-class.component';
import { Colourable, disciplineTint } from '../../../shared/discipline-colour.utils';
import { keepFocus } from '../../../shared/keep-focus.utils';
import { Loader, loader } from '../../../shared/loader.utils';
import { PartnerLineComponent } from '../../../shared/partners/partner-line/partner-line.component';
import { STAGE, UI } from '../../../shared/ui.imports';
import { UsualTimesComponent } from '../../../shared/usual-times/usual-times.component';
import { AwayService } from '../away/away.service';
import {
  AgendaDay,
  CalendarView,
  StudentCalendarService,
  UPCOMING_DAYS,
} from './student-calendar.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { BadgeStripComponent } from '../../../shared/achievements/badge-strip/badge-strip.component';
import { ChallengeCardsComponent } from '../challenge-cards/challenge-cards.component';
import { TermOfferComponent } from '../term-card/term-offer/term-offer.component';
import { SchoolEventsService } from '../../../core/school-events.service';
import { occurrences, onDay } from '../../../shared/events/event-dates.utils';
import { NextEventsComponent } from '../../../shared/events/next-events/next-events.component';
import { AgendaHeaderComponent } from './agenda-header/agenda-header.component';
import { AgendaEventsComponent } from './agenda-events/agenda-events.component';
import { RecapsService } from '../../../core/recaps.service';
import { BoardAsksComponent } from './board-asks/board-asks.component';
import { NewRecapsComponent } from './new-recaps/new-recaps.component';
import { PartnerAsksComponent } from '../partner-asks/partner-asks.component';
import { SessionActionsComponent } from '../session-actions/session-actions.component';
import { SessionActionsService } from '../session-actions/session-actions.service';
import { SpotBannerComponent } from './spot-banner/spot-banner.component';
import { WelcomeCardComponent } from './welcome-card/welcome-card.component';
import { storeFlag, storedFlag } from '../../../shared/stored-flag.utils';

/** Whether they folded the next two weeks, on this device. */
const FOLDED = 'home.agenda-folded';

/**
 * The student's Home: the next class on the dark stage with "I can't come"
 * and its deadline, then an open spot they can take as a ticket, the next
 * two weeks with the events among the classes, the next school events, and
 * recoveries and classes as tiles. The two weeks can be folded, which this
 * device remembers; the full month is one tap away.
 */
@Component({
  selector: 'app-student-calendar-page',
  imports: [
    UI,
    STAGE,
    RouterLink,
    NextClassComponent,
    PartnerAsksComponent,
    BoardAsksComponent,
    PartnerLineComponent,
    SessionActionsComponent,
    BadgeStripComponent,
    TermOfferComponent,
    ChallengeCardsComponent,
    NextEventsComponent,
    AgendaHeaderComponent,
    AgendaEventsComponent,
    SpotBannerComponent,
    NewRecapsComponent,
    WelcomeCardComponent,
    UsualTimesComponent,
  ],
  templateUrl: './student-calendar.component.html',
  styleUrl: './student-calendar.component.scss',
})
export class StudentCalendarComponent {
  private readonly api = inject(StudentApiService);
  private readonly language = inject(LanguageService);
  private readonly calendar = inject(StudentCalendarService);
  protected readonly actions = inject(SessionActionsService);
  protected readonly session = inject(SessionService);
  protected readonly spots = inject(StudentSpotsService);
  protected readonly events = inject(SchoolEventsService);
  protected readonly recaps = inject(RecapsService);
  private readonly partners = inject(StudentPartnersService);
  private readonly away = inject(AwayService);

  protected readonly upcomingDays = UPCOMING_DAYS;
  private readonly clock = inject(SchoolClockService);
  protected readonly today = this.clock.today;
  protected readonly view = signal<CalendarView>('upcoming');
  protected readonly folded = signal(storedFlag(FOLDED));
  /** First day of the month shown in the month view. */
  protected readonly month = signal(this.today().slice(0, 8) + '01');

  protected readonly enrolled = loader(
    () => true,
    async () => (await this.api.classes()).data,
    { whenBack: true },
  );
  /** From today on. The next class may be further out than the list, so it looks beyond it. */
  protected readonly ahead = loader(
    () => this.today(),
    (today) => this.api.sessions(today, addDays(today, 45)),
    { keep: true, whenBack: true },
  );
  /** The month shown; null in the list of the next days, which `ahead` covers. */
  protected readonly monthDates = loader(
    () => (this.view() === 'month' ? this.range().join(' ') : null),
    async (days) => {
      const [from, to] = days?.split(' ') ?? [];
      return from && to ? this.api.sessions(from, to) : null;
    },
    { whenBack: true },
  );
  private readonly absences: Loader<AbsenceList | null> = loader(
    () => true,
    // The figure is a shortcut: when it can't be had, the one on screen stays, and My absences shows the error.
    () => this.api.absences().catch(() => this.absences.value() ?? null),
    { whenBack: true },
  );
  private readonly partnersAsked = signal(false);
  protected readonly failed = computed(() => this.enrolled.failed() || this.ahead.failed());
  protected readonly loaded = computed(
    () =>
      !!this.enrolled.value() &&
      !!this.ahead.value() &&
      this.absences.value() !== undefined &&
      this.partnersAsked(),
  );
  /** The answer the list is drawn from. */
  private readonly shown = computed(() =>
    this.view() === 'month' ? this.monthDates.value() : this.ahead.value(),
  );
  protected readonly listLoading = computed(() => !this.shown());
  protected readonly timezone = computed(() => this.ahead.value()?.timezone ?? 'UTC');

  protected readonly classes = computed<Enrolment[]>(() => this.enrolled.value() ?? []);
  /** A class they go on with next term counts once. */
  protected readonly classCount = computed(
    () => new Set(this.classes().map((e) => e.dance_class_id)).size,
  );
  private readonly sessions = computed<StudentSession[]>(() => {
    const [from, to] = this.range();
    const days = this.shown()?.data.filter((s) => s.date >= from && s.date <= to) ?? [];
    // What is over is not among the next classes; the month keeps it.
    return this.view() === 'month' ? days : days.filter((s) => !this.calendar.isOver(s));
  });
  protected readonly recoveries = computed(() => this.absences.value()?.recoveries ?? null);
  /** The school's limit of absences per term, when it has one. */
  protected readonly absenceMax = computed(() => this.ahead.value()?.absence_limit?.max ?? null);

  protected readonly firstName = computed(() => (this.session.user()?.name ?? '').split(' ')[0]);
  protected readonly todayLabel = computed(() =>
    formatDate(this.today(), this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  );

  /** The next class that hasn't ended and isn't cancelled. */
  protected readonly next = computed(() => this.calendar.next(this.ahead.value()?.data ?? []));

  /** The soonest open spot, for the banner. */
  protected readonly spot = computed<AvailableSpot | undefined>(() => this.spots.available()[0]);

  /** The event dates in the days shown. */
  private readonly eventDates = computed(() => {
    const [from, to] = this.range();
    return occurrences(this.events.events(), from, to);
  });
  protected eventsOn(day: string) {
    return onDay(this.eventDates(), day);
  }

  /** Only the days that have a class, an event or a holiday. */
  protected readonly agenda = computed<AgendaDay[]>(() => {
    const [from, to] = this.range();
    const eventDays = new Set<string>();
    for (let d = from; d <= to; d = addDays(d, 1)) if (this.eventsOn(d).length) eventDays.add(d);
    return this.calendar.agenda(this.sessions(), this.shown()?.holidays ?? [], from, to, eventDays);
  });

  /** The classes in the next days that will be held, for the folded title. */
  protected readonly classesAhead = computed(
    () => this.sessions().filter((s) => s.status !== 'cancelled').length,
  );

  constructor() {
    // On opening the page, and again each time they come back to it.
    effect(() => {
      this.clock.visits();
      untracked(() => {
        void this.partners.refreshQuietly().then(() => this.partnersAsked.set(true));
      });
    });
  }

  protected retry(): void {
    void this.enrolled.reload();
    void this.ahead.reload();
  }

  protected weekday(iso: string): string {
    return formatDate(iso, this.language.current(), { weekday: 'short' }).replace('.', '');
  }
  protected dayNumber(iso: string): string {
    return String(fromIsoDate(iso).getDate());
  }
  /** The colour of a class's discipline, for its date and dot. */
  protected tint(item: { class?: { discipline: Colourable } }): string {
    return disciplineTint(item.class?.discipline);
  }
  protected toggleFold(): void {
    this.folded.update((f) => !f);
    storeFlag(FOLDED, this.folded());
  }

  /** The button goes with the change: the keyboard goes to the ones in its place. */
  protected show(view: CalendarView): void {
    void keepFocus(async () => this.view.set(view), true);
    if (view === 'month') this.month.set(this.today().slice(0, 8) + '01');
  }

  protected move(months: number): void {
    this.month.set(this.calendar.shiftMonth(this.month(), months));
  }

  report(s: StudentSession): Promise<void> {
    return this.act(() => this.actions.report(s, this.timezone()));
  }

  withdraw(s: StudentSession): Promise<void> {
    return this.act(() => this.actions.withdraw(s));
  }

  takeSpot(o: AvailableSpot): Promise<void> {
    return this.act(() => this.actions.take(o));
  }

  releaseSpot(s: StudentSession): Promise<void> {
    return this.act(() => this.actions.release(s));
  }

  /** One notice for all their classes between two dates. */
  protected goAway(): Promise<void> {
    return this.act(() => this.away.open());
  }

  /** Does it and, when something was sent, loads the page again. */
  private act(action: () => Promise<unknown>): Promise<void> {
    return keepFocus(async () => {
      if (await action()) await this.reload();
    }, true);
  }

  private async reload(): Promise<void> {
    await Promise.all([
      this.ahead.reload(),
      this.monthDates.reload(),
      this.absences.reload(),
      this.spots.refresh(),
    ]);
  }

  private range(): [string, string] {
    return this.calendar.range(this.view(), this.today(), this.month());
  }
}
