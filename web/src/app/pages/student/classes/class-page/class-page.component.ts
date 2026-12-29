import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { StudentSession } from '../../../../core/school.model';
import { MyClassTerm } from '../../../../core/models/student-classes.model';
import { StudentApiService } from '../../../../core/student-api.service';
import { StudentPartnersService } from '../../../../core/student-partners.service';
import { formatDate } from '../../../../shared/dates.utils';
import { countKey, changeTexts, classTitle } from '../../../../shared/labels.utils';
import { keepFocus } from '../../../../shared/keep-focus.utils';
import { loader } from '../../../../shared/loader.utils';
import { hasStarted } from '../../../../shared/sessions/session-status.utils';
import { RingComponent } from '../../../../shared/ui/ring/ring.component';
import { RoleChipComponent } from '../../../../shared/role-chip/role-chip.component';
import { STAGE, UI } from '../../../../shared/ui.imports';
import { duration, percent } from '../../progress/progress.utils';
import { SessionActionsService } from '../../session-actions/session-actions.service';
import { ClassDatesComponent } from '../class-dates/class-dates.component';
import { ClassPartnerComponent } from '../class-partner/class-partner.component';
import { classLine } from '../classes.utils';

/**
 * One of the student's classes in a term: how it is going on the dark panel
 * once a date was held,
 * the dates to come with what they can do about each, the last ones held, their
 * partner, and the same figures in each term they took it, which open that term
 * here.
 */
@Component({
  selector: 'app-class-page',
  imports: [
    UI,
    STAGE,
    RouterLink,
    RingComponent,
    ClassDatesComponent,
    ClassPartnerComponent,
    RoleChipComponent,
  ],
  templateUrl: './class-page.component.html',
  styleUrl: './class-page.component.scss',
})
export class ClassPageComponent {
  protected readonly countKey = countKey;
  private readonly api = inject(StudentApiService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  private readonly today = this.clock.today;
  protected readonly actions = inject(SessionActionsService);
  protected readonly partners = inject(StudentPartnersService);

  /** From the route. */
  readonly id = input.required<string>();
  /** From the address (?term=): the term to show; without it, the one running. */
  readonly term = input<string>();

  protected readonly page = loader(
    () => `${this.id()}:${Number(this.term()) || ''}`,
    () => this.api.myClass(Number(this.id()), Number(this.term()) || undefined),
    { keep: true },
  );
  protected readonly data = computed(() => this.page.value() ?? null);
  /** Not one of theirs, or gone: trying again would not help. */
  protected readonly notFound = computed(() => {
    const err = this.page.error();
    return err instanceof HttpErrorResponse && err.status === 404;
  });

  protected readonly title = computed(() => {
    const c = this.data()?.enrolment.class;
    return c ? classTitle(c) : '';
  });
  protected readonly line = computed(() => {
    const c = this.data()?.enrolment.class;
    return c ? classLine(c, this.language.current()) : '';
  });
  /** Whether the term shown has dates left, those they can't come to included. */
  private readonly goesOn = computed(
    () =>
      !!this.data()?.sessions.some(
        (s) => s.status === 'scheduled' && !hasStarted(s, this.clock.now()),
      ),
  );
  /** Their partner; while the term has dates left, also asking for one or how that is going. */
  protected readonly partnerCard = computed(() => {
    const d = this.data();
    if (!d) return false;
    const e = d.enrolment;
    if (e.partner) return true;
    const asks = this.partners.canAsk() || this.partners.sentFor(e) || this.partners.acceptedFor(e);
    return !!e.role && this.goesOn() && !!asks;
  });
  /** Its new day, time or room, while the term shown has dates left. */
  protected readonly change = computed(() => {
    const d = this.data();
    return d && this.goesOn() ? changeTexts(d.change, this.language.current()) : null;
  });
  protected readonly figures = computed(() => {
    const s = this.data()?.stats;
    if (!s) return [];
    return [
      { label: 'myClasses.figures.attendance', value: percent(s.attendance) },
      { label: 'progress.time', value: duration(s.minutes, this.language.current()) },
      { label: 'myClasses.figures.notices', value: s.notices },
      { label: 'myClasses.figures.late', value: s.late },
      { label: 'myClasses.figures.left', value: s.left },
    ];
  });
  /** The day of the first class, for a term that has not started. */
  protected readonly starts = computed(() => {
    const d = this.data();
    const first = d?.sessions.find((s) => s.status === 'scheduled');
    return first && !d?.stats.held && first.date >= this.today() ? this.day(first.date) : null;
  });
  /** The absences used in this term, when the school has a limit. */
  protected readonly limit = computed(() => {
    const d = this.data();
    if (!d?.absence_limit || !this.goesOn()) return null;
    return {
      max: d.absence_limit.max,
      used: d.absence_limit.used[d.enrolment.term_id] ?? 0,
      term: d.enrolment.term?.name,
    };
  });
  /** Every term and, with more than one, all of them together. */
  protected readonly terms = computed(() => {
    const d = this.data();
    if (!d) return [];
    const lang = this.language.current();
    return d.terms.map((t) => ({
      ...t,
      percent: percent(t.attendance),
      time: duration(t.minutes, lang),
      shown: t.id === d.enrolment.term_id,
      begun: this.begun(t),
    }));
  });
  /** Classes of the term have gone by, though none may count: all on a pause, or cancelled. */
  private begun(t: MyClassTerm): boolean {
    const d = this.data()!;
    const today = this.today();
    return t.id === d.enrolment.term_id
      ? d.sessions.some((s) => s.status === 'scheduled' && s.date < today)
      : t.starts_on <= today;
  }

  protected readonly total = computed(() => {
    const all = this.data()?.all_time;
    if (!all?.since) return null;
    return {
      n: all.danced,
      time: duration(all.minutes, this.language.current()),
      since: formatDate(all.since, this.language.current(), { month: 'long', year: 'numeric' }),
    };
  });

  constructor() {
    void this.partners.refreshQuietly();
  }

  protected async report(s: StudentSession): Promise<void> {
    await keepFocus(async () => {
      if (await this.actions.report(s, this.data()!.timezone)) await this.page.reload();
    }, true);
  }

  protected async withdraw(s: StudentSession): Promise<void> {
    await keepFocus(async () => {
      if (await this.actions.withdraw(s)) await this.page.reload();
    }, true);
  }

  private day(iso: string): string {
    return formatDate(iso, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }
}
