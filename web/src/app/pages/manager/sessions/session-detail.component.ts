import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { LanguageService } from '../../../core/language.service';
import { NotifyService } from '../../../core/notify.service';
import { StatsApiService } from '../../../core/stats-api.service';
import { ClassesApiService } from '../../../core/classes-api.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import {
  CoveringStudent,
  RosterStudent,
  SessionVisitor,
  TeacherAbsence,
} from '../../../core/school.model';
import { SessionDatesApiService } from '../../../core/session-dates-api.service';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { formatInstant } from '../../../shared/dates.utils';
import { DialogService } from '../../../shared/dialog.service';
import { disciplineTint } from '../../../shared/discipline-colour.utils';
import { SessionRecapComponent } from '../../../shared/recaps/session-recap/session-recap.component';
import { UI } from '../../../shared/ui.imports';
import { ClassDialogComponent } from '../calendar/class-dialog/class-dialog.component';
import { DateNoticesComponent } from './date-notices/date-notices.component';
import { HowItWentComponent } from './how-it-went/how-it-went.component';
import { SessionChangesService } from './session-changes.service';
import { SessionOutcome, sessionOutcome } from './how-it-went/session-outcome.utils';
import { SessionHeadComponent } from '../../../shared/sessions/session-head/session-head.component';
import { SessionFiguresComponent } from './session-figures/session-figures.component';
import { SessionRosterComponent } from '../../../shared/sessions/session-roster/session-roster.component';
import { removeNotice } from '../../../shared/sessions/remove-notice.utils';
import { SessionVisitorsService } from '../../../shared/sessions/session-visitors.service';
import { hasEnded, hasStarted } from '../../../shared/sessions/session-status.utils';
import { loader } from '../../../shared/loader.utils';
import { actionRunner } from '../../../shared/action-runner.utils';

/**
 * One dated session. First its status, with arrows to the class's previous
 * and next date, then three figures (coming, the role balance, open spots)
 * beside who is coming in a column per role, with the students covering open
 * spots inside their role. Those not coming follow, each with In time or Late.
 * Once the class has started, "How it went" compares the date with the rest
 * of the term and takes the place of the figures and the notice deadline, so
 * the roster, now in the past tense, uses the full width. Editing the weekly
 * class, another time, room or teacher for this date alone, cancelling and
 * blocking spots sit in the More menu. Above it all, what is special about the
 * date: its own time, room or teacher, and a teacher who can't teach it.
 */
@Component({
  selector: 'app-session-detail-page',
  imports: [
    UI,
    HlmDropdownMenuImports,
    DateNoticesComponent,
    SessionFiguresComponent,
    HowItWentComponent,
    SessionHeadComponent,
    SessionRosterComponent,
    SessionRecapComponent,
  ],
  templateUrl: './session-detail.component.html',
  styleUrl: './session-detail.component.scss',
})
export class SessionDetailComponent {
  private readonly statsApi = inject(StatsApiService);
  private readonly classesApi = inject(ClassesApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly changes = inject(SessionChangesService);
  private readonly dates = inject(SessionDatesApiService);
  private readonly visitors = inject(SessionVisitorsService);
  private readonly clock = inject(SchoolClockService);

  /** From the route. */
  readonly id = input.required<string>();

  /** The date in the address; the last one stays on screen while stepping to the next. */
  protected readonly loaded = loader(
    () => Number(this.id()),
    async (id) => (await this.dates.get(id)).data,
    { keep: true, whenBack: true },
  );
  protected readonly detail = computed(() => this.loaded.value() ?? null);
  /** On the way to another date: what is on screen is still the last one, so nothing on it can be used. */
  protected readonly stepping = computed(() => {
    const s = this.detail();
    return !!s && s.id !== Number(this.id());
  });
  /** Once the class has started, how it went against the term's other dates. */
  protected readonly wentLike = loader(
    () => this.loaded.value(),
    async (s): Promise<{ of: number; outcome: SessionOutcome | null } | null> => {
      if (!s || !hasStarted(s, this.clock.now())) return null;
      const stats = await this.statsApi.classStats(s.class.id, s.term.id);
      return { of: s.id, outcome: sessionOutcome(s, stats, this.language.current()) };
    },
    { keep: true },
  );
  protected readonly outcome = computed(() => {
    const went = this.wentLike.value();
    return went && went.of === this.detail()?.id ? went.outcome : null;
  });
  private readonly action = actionRunner(() => this.loaded.reload());
  /** What a dialog needs is loaded before it opens. */
  private readonly opening = actionRunner();
  protected readonly busy = this.action.busy;
  /** The tint that tints the class by its discipline. */
  protected readonly tint = computed(() => disciplineTint(this.detail()?.class.discipline));

  /** Open spots are off for this class (timetable) or for this day. */
  protected readonly spotsBlocked = computed(() => {
    const s = this.detail();
    return (
      !!s &&
      s.status === 'scheduled' &&
      s.class.discipline.partnered &&
      (s.open_spots_blocked || s.class.open_spots_blocked)
    );
  });

  /** Only a date that goes ahead has spots to block, unless the class never offers them. */
  protected readonly canBlockSpots = computed(() => {
    const s = this.detail();
    return (
      !!s && s.status === 'scheduled' && s.class.discipline.partnered && !s.class.open_spots_blocked
    );
  });

  /** The date went ahead and has started: the page then looks back on it. */
  protected readonly held = computed(() => {
    const s = this.detail();
    return !!s && hasStarted(s, this.clock.now());
  });
  /** Figures beside the roster: only for a date that goes ahead and has not started. */
  protected readonly split = computed(() => this.detail()?.status === 'scheduled' && !this.held());

  /** The menu has more than what sits beside it on a wide screen: not for a date off on a holiday. */
  protected readonly hasMore = computed(() => {
    const s = this.detail();
    return s?.cancel_reason !== 'holiday' || !!s.usual;
  });

  /** The role still short, until the class ends: a manager can fill it by hand. */
  protected readonly missing = computed(() => {
    const s = this.detail();
    const open = !!s && s.status === 'scheduled' && Date.parse(s.ends_at) > this.clock.now();
    return open ? s.counts.missing : null;
  });

  protected readonly deadlineLabel = computed(() => {
    const s = this.detail();
    return s ? formatInstant(s.deadline, this.language.current(), this.clock.timezone()) : '';
  });

  /**
   * Edit the weekly class this date belongs to (every week from today). If
   * the change removes this date, go to the calendar.
   */
  async editClass(): Promise<void> {
    const s = this.detail()!;
    let changed: boolean | undefined;
    await this.opening.run(async () => {
      const danceClass = (await this.classesApi.list()).find((c) => c.id === s.class.id);
      if (!danceClass) return;
      changed = await this.dialogs.open<boolean>(ClassDialogComponent, { danceClass }, 'lg');
    });
    if (!changed) return;
    // Unless they have stepped to another date meanwhile.
    const here = () => Number(this.id()) === s.id;
    try {
      const { data } = await this.dates.get(s.id);
      if (here()) this.loaded.value.set(data);
    } catch {
      if (here()) await this.router.navigateByUrl('/manager/calendar');
    }
  }

  async update(changes: { status?: 'scheduled' | 'cancelled'; open_spots_blocked?: boolean }) {
    await this.action.run(() => this.dates.update(this.detail()!.id, changes), 'common.saved');
  }

  /** Cancel this date, telling the students expected at it. */
  async cancel(): Promise<void> {
    if (await this.changes.cancel(this.detail()!)) await this.loaded.reload();
  }

  /** A date with a time or room of its own keeps it during a holiday, unless it is cancelled too. */
  async cancelForGood(): Promise<void> {
    if (await this.changes.cancelForGood(this.detail()!)) await this.loaded.reload();
  }

  /** Put a cancelled date back on; once it is over there is nobody left to tell. */
  async restore(): Promise<void> {
    const s = this.detail()!;
    if (hasEnded(s, this.clock.now())) await this.update({ status: 'scheduled' });
    else if (await this.changes.restore(s)) await this.loaded.reload();
  }

  /** Another time or room for this date alone. */
  async move(): Promise<void> {
    if (await this.changes.move(this.detail()!)) await this.loaded.reload();
  }

  /** Someone else teaches this date alone. */
  async teachers(): Promise<void> {
    if (await this.changes.teachers(this.detail()!)) await this.loaded.reload();
  }

  async teachersBack(): Promise<void> {
    if (await this.changes.teachersBack(this.detail()!)) await this.loaded.reload();
  }

  /** Someone fills the missing role, only this date. */
  async cover(): Promise<void> {
    if (await this.changes.cover(this.detail()!)) await this.loaded.reload();
  }

  async moveBack(): Promise<void> {
    const s = this.detail()!;
    if (await this.changes.moveBack(s, s.usual!)) await this.loaded.reload();
  }

  /** A teacher can't teach it: the school found a way, or not after all. */
  async settle(absence: TeacherAbsence): Promise<void> {
    await this.action.run(
      () => this.dates.settleTeacher(absence.id, !absence.handled),
      'common.saved',
    );
  }

  async markAbsent(st: RosterStudent): Promise<void> {
    await this.action.run(
      () => this.dates.recordAbsence(this.detail()!.id, st.user_id),
      'common.saved',
    );
  }

  async removeAbsence(st: RosterStudent): Promise<void> {
    const ok = await confirm(this.dialogs, {
      title: 'session.removeAbsence',
      message: this.translate.instant('session.removeConfirm', { name: st.name }),
      confirm: 'session.removeAbsence',
    });
    if (ok)
      await this.action.run(
        () =>
          removeNotice(this.dialogs, (confirmed) =>
            this.dates.removeAbsence(st.absence!.id, confirmed),
          ),
        'common.saved',
      );
  }

  /** Someone comes to this date only, without an account. */
  async addVisitor(): Promise<void> {
    const s = this.detail()!;
    if (await this.visitors.add(s, (visitor) => this.dates.addVisitor(s.id, visitor)))
      this.notify.success('visitors.added');
    // Without a yes too: the answer may have been lost, and they are on the list.
    await this.loaded.reload();
  }

  async priceVisitor(v: SessionVisitor): Promise<void> {
    const saved = await this.visitors.changePrice(this.detail()!, v, (price) =>
      this.dates.priceVisitor(v.id, price),
    );
    if (saved) await this.loaded.reload();
  }

  async removeVisitor(v: SessionVisitor): Promise<void> {
    if (await this.visitors.confirmRemoval(v))
      await this.action.run(() => this.dates.removeVisitor(v.id), 'common.saved');
  }

  async releaseSpot(c: CoveringStudent): Promise<void> {
    const ok = await confirm(this.dialogs, {
      title: 'spots.managerRelease',
      message: this.translate.instant(
        this.held() ? 'spots.managerReleaseConfirm' : 'spots.managerReleaseTell',
        { name: c.name },
      ),
      confirm: 'spots.managerRelease',
    });
    if (ok) await this.action.run(() => this.dates.releaseSpot(c.id), 'common.saved');
  }
}
