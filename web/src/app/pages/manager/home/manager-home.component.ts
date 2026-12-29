import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ManagerEventsService } from '../../../core/manager-events.service';
import { NextEventsComponent } from '../../../shared/events/next-events/next-events.component';
import { LanguageService } from '../../../core/language.service';
import { StatsApiService } from '../../../core/stats-api.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SessionService } from '../../../core/session.service';
import { formatDate } from '../../../shared/dates.utils';
import { countKey } from '../../../shared/labels.utils';
import { STAGE, UI } from '../../../shared/ui.imports';
import { comingText } from '../../../shared/sessions/session-status.utils';
import { AttentionItem, ManagerHomeService, UpcomingDay } from './manager-home.service';
import { AttentionListComponent } from './attention-list/attention-list.component';
import { GettingStartedComponent } from './getting-started/getting-started.component';
import { PushOfferComponent } from '../../../shared/notifications/push-offer/push-offer.component';
import { setupState } from './getting-started/setup-steps.utils';
import { DriftingCardComponent } from './drifting-card/drifting-card.component';
import { PartnerRequestsComponent } from '../partner-requests/partner-requests.component';
import { NextDaysComponent } from './next-days/next-days.component';
import { TodayCardComponent } from './today-card/today-card.component';
import { loader } from '../../../shared/loader.utils';

/**
 * The manager's Today. The dark stage on top says how many students come
 * today and in how many classes, or, on a day without classes, which class
 * is next; then what needs attention (see AttentionListComponent), the
 * partner requests to approve, today's
 * classes as cards tinted by discipline (left out on a day without classes),
 * students who may be drifting away, the next events and the next days, one
 * line per class. While a first step the school needs is to do, a Getting
 * started list comes first; after that it is one line, under today's classes.
 */
@Component({
  selector: 'app-manager-home-page',
  imports: [
    UI,
    STAGE,
    RouterLink,
    AttentionListComponent,
    PartnerRequestsComponent,
    TodayCardComponent,
    NextDaysComponent,
    GettingStartedComponent,
    DriftingCardComponent,
    NextEventsComponent,
    PushOfferComponent,
  ],
  templateUrl: './manager-home.component.html',
  styleUrl: './manager-home.component.scss',
})
export class ManagerHomeComponent {
  protected readonly countKey = countKey;
  private readonly api = inject(StatsApiService);
  private readonly language = inject(LanguageService);
  private readonly home = inject(ManagerHomeService);
  private readonly managerEvents = inject(ManagerEventsService);
  /** Events students can see, for the "Next events" card. */
  protected readonly events = computed(() =>
    this.managerEvents.events().filter((e) => e.state !== 'draft'),
  );
  protected readonly session = inject(SessionService);
  private readonly clock = inject(SchoolClockService);

  /** Asked again when the day changes, for a page left open overnight. */
  protected readonly board = loader(
    () => this.clock.today(),
    () => this.api.dashboard(),
    { keep: true },
  );
  protected readonly sessions = computed(() => this.board.value()?.data ?? []);
  /** The day the figures are about. */
  protected readonly today = computed(() => this.board.value()?.today ?? this.clock.today());
  protected readonly timezone = computed(() => this.board.value()?.timezone ?? 'UTC');
  private readonly extra = computed(() => this.board.value()?.attention ?? null);
  /** Not in the public demo, which keeps most of those steps closed. */
  protected readonly setup = computed(() =>
    this.session.demo() ? null : (this.board.value()?.setup ?? null),
  );
  protected readonly setupState = computed(() => setupState(this.setup()));

  protected readonly firstName = computed(() => (this.session.user()?.name ?? '').split(' ')[0]);
  protected readonly todayLabel = computed(() =>
    formatDate(this.today(), this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  );

  protected readonly todaySessions = computed(() =>
    this.sessions().filter((s) => s.date === this.today()),
  );

  /** Today's figures for the stage, counting only classes that go ahead. */
  protected readonly todayTotals = computed(() => {
    const live = this.todaySessions().filter((s) => s.status === 'scheduled');
    let coming = 0;
    let enrolled = 0;
    let spots = 0;
    let visitors = 0;
    let open = 0;
    let absent = 0;
    for (const s of live) {
      const { params } = comingText(s.counts);
      coming += params.total;
      enrolled += params.enrolled;
      spots += params.spots;
      visitors += params.visitors;
      open += s.open_spots?.count ?? 0;
      absent += s.counts.absent.total;
    }
    return { classes: live.length, coming, enrolled, spots, visitors, open, absent };
  });

  /** On a day without classes, the stage shows the next class that goes ahead instead. */
  protected readonly nextClass = computed(() => {
    const next = this.sessions().find((s) => s.date > this.today() && s.status === 'scheduled');
    if (!next) return null;
    return {
      session: next,
      when: formatDate(next.date, this.language.current(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
      coming: comingText(next.counts),
    };
  });

  protected readonly upcoming = computed<UpcomingDay[]>(() =>
    this.home.upcomingDays(this.sessions(), this.today(), this.language.current()),
  );

  /** The exceptions, most urgent first. Each one links to where it is fixed. */
  protected readonly attention = computed<AttentionItem[]>(() => {
    this.language.current();
    return this.home.attention(this.sessions(), this.extra(), this.today());
  });

  /** Couples to approve, in their own card below: it is not all good while there are some. */
  protected readonly couplesWaiting = computed(() => !!this.extra()?.partner_requests);

  constructor() {
    // The events card is extra: Today works without it.
    this.managerEvents.load().catch(() => undefined);
  }
}
