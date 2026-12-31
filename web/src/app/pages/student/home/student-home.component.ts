import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../core/language.service';
import { StudentApiService } from '../../../core/student-api.service';
import { AvailableSpot, Enrolment } from '../../../core/school.model';
import { SessionService } from '../../../core/session.service';
import { StudentPartnersService } from '../../../core/student-partners.service';
import { AbsenceList } from '../../../core/models/absences.model';
import { StudentSpotsService } from '../../../core/student-spots.service';
import { addDays, formatDate } from '../../../shared/dates.utils';
import { NextClassComponent } from './next-class/next-class.component';
import { Loader, loader } from '../../../shared/loader.utils';
import { STAGE, UI } from '../../../shared/ui.imports';
import { AgendaComponent } from './agenda/agenda.component';
import { UPCOMING_DAYS } from './agenda/agenda.utils';
import { hasEnded } from '../../../shared/sessions/session-status.utils';
import { SchoolClockService } from '../../../core/school-clock.service';
import { BadgeStripComponent } from '../../../shared/achievements/badge-strip/badge-strip.component';
import { ChallengeCardsComponent } from '../challenge-cards/challenge-cards.component';
import { TermOfferComponent } from '../term-card/term-offer/term-offer.component';
import { SchoolEventsService } from '../../../core/school-events.service';
import { NextEventsComponent } from '../../../shared/events/next-events/next-events.component';
import { RecapsService } from '../../../core/recaps.service';
import { BoardAsksComponent } from './board-asks/board-asks.component';
import { NewRecapsComponent } from './new-recaps/new-recaps.component';
import { PartnerAsksComponent } from '../partner-asks/partner-asks.component';
import { sessionActions } from '../session-actions/session-actions.utils';
import { SpotBannerComponent } from './spot-banner/spot-banner.component';
import { WelcomeCardComponent } from './welcome-card/welcome-card.component';

/**
 * The student's Home: the next class on the dark stage with "I can't come"
 * and its deadline, then an open spot they can take as a ticket, the next
 * two weeks with the events among the classes, the next school events, and
 * recoveries and classes as tiles.
 */
@Component({
  selector: 'app-student-home-page',
  imports: [
    UI,
    STAGE,
    RouterLink,
    NextClassComponent,
    PartnerAsksComponent,
    BoardAsksComponent,
    BadgeStripComponent,
    TermOfferComponent,
    ChallengeCardsComponent,
    NextEventsComponent,
    AgendaComponent,
    SpotBannerComponent,
    NewRecapsComponent,
    WelcomeCardComponent,
  ],
  templateUrl: './student-home.component.html',
  styleUrl: './student-home.component.scss',
})
export class StudentHomeComponent {
  private readonly api = inject(StudentApiService);
  private readonly language = inject(LanguageService);
  protected readonly actions = sessionActions(() => this.reload());
  protected readonly session = inject(SessionService);
  protected readonly spots = inject(StudentSpotsService);
  protected readonly events = inject(SchoolEventsService);
  protected readonly recaps = inject(RecapsService);
  private readonly partners = inject(StudentPartnersService);

  protected readonly upcomingDays = UPCOMING_DAYS;
  private readonly clock = inject(SchoolClockService);
  protected readonly today = this.clock.today;
  private readonly agenda = viewChild(AgendaComponent);

  protected readonly enrolled = loader(async () => (await this.api.classes()).data, {
    whenBack: true,
  });
  /** From today on. The next class may be further out than the list, so it looks beyond it. */
  protected readonly ahead = loader(
    () => this.today(),
    (today) => this.api.sessions(today, addDays(today, 45)),
    { keep: true, whenBack: true },
  );
  private readonly absences: Loader<AbsenceList | null> = loader(
    // The figure is a shortcut: when it can't be had, the one on screen stays, and My absences shows the error.
    () => this.api.absences().catch(() => this.absences.value() ?? null),
    { whenBack: true },
  );
  private readonly partnersAsked = signal(false);
  protected readonly failed = computed(() => this.enrolled.failed() || this.ahead.failed());
  protected readonly error = computed(() => this.enrolled.error() ?? this.ahead.error());
  protected readonly loaded = computed(
    () =>
      !!this.enrolled.value() &&
      !!this.ahead.value() &&
      this.absences.value() !== undefined &&
      this.partnersAsked(),
  );
  protected readonly classes = computed<Enrolment[]>(() => this.enrolled.value() ?? []);
  /** A class they go on with next term counts once. */
  protected readonly classCount = computed(
    () => new Set(this.classes().map((e) => e.dance_class_id)).size,
  );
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

  /** The next class that hasn't ended, isn't cancelled and isn't in a pause of theirs. */
  protected readonly next = computed(() =>
    this.ahead
      .value()
      ?.data.find((s) => s.status === 'scheduled' && !s.paused && !hasEnded(s, this.clock.now())),
  );

  /** The soonest open spot, for the banner. */
  protected readonly spot = computed<AvailableSpot | undefined>(() => this.spots.available()[0]);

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

  private async reload(): Promise<void> {
    await Promise.all([
      this.ahead.reload(),
      this.agenda()?.reload(),
      this.absences.reload(),
      this.spots.refreshQuietly(),
    ]);
  }
}
