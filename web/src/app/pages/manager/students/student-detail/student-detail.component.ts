import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import { StyleLevels } from '../../../../core/models/levels.model';
import {
  DanceRole,
  Enrolment,
  PriceUnit,
  RecoveryInput,
  RecoverySummary,
  Student,
  Term,
} from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { AbsenceListComponent } from '../../../../shared/absence-list/absence-list.component';
import { RecoveriesComponent } from '../../../../shared/recoveries/recoveries.component';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatDate, isoDateIn } from '../../../../shared/dates.utils';
import { editEnrolmentDates } from '../../../../shared/enrolment-dates.utils';
import { countKey } from '../../../../shared/labels.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { CouplesService } from '../../../../shared/partners/couples.service';
import { ErasePersonComponent } from '../../../../shared/erase-person/erase-person.component';
import { TwoFactorOffComponent } from '../../../../shared/two-factor-off/two-factor-off.component';
import { UI } from '../../../../shared/ui.imports';
import { EnrolDialogComponent } from '../enrol-dialog/enrol-dialog.component';
import { MoveDialogComponent, MoveDialogData, Moved } from '../move-dialog/move-dialog.component';
import { STUDENT_FIELDS } from '../student-fields.config';
import { StudentStatsComponent } from './student-stats/student-stats.component';
import { StudentBadgesComponent } from './student-badges/student-badges.component';
import { StudentClassesComponent } from './student-classes/student-classes.component';
import { splitHistory } from './student-detail.utils';
import { StudentHistoryComponent } from './student-history/student-history.component';
import { StudentLevelsComponent } from './student-levels/student-levels.component';
import { StudentPausesComponent } from './student-pauses/student-pauses.component';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { loader } from '../../../../shared/loader.utils';
import { AccountStatusComponent } from '../../../../shared/account-status/account-status.component';

type StudentTab = 'details' | 'stats' | 'badges' | 'history';

/**
 * One student, for managers, in tabs. Details is what matters now: their
 * levels at a glance, the classes of the terms running or about to start,
 * this term's absences and their recoveries, beside their contact, invitation
 * and pauses. Statistics has their figures (see StudentStatsComponent),
 * Badges their achievements when the school has them on, and History what is
 * over: the levels they went through and every earlier term with its classes
 * and absences. The tab is kept in the address (?tab=stats).
 */
@Component({
  selector: 'app-student-detail-page',
  imports: [
    AccountStatusComponent,
    UI,
    HlmTabsImports,
    AbsenceListComponent,
    RecoveriesComponent,
    StudentStatsComponent,
    StudentBadgesComponent,
    StudentPausesComponent,
    StudentLevelsComponent,
    StudentClassesComponent,
    StudentHistoryComponent,
    TwoFactorOffComponent,
    ErasePersonComponent,
  ],
  templateUrl: './student-detail.component.html',
  styleUrl: './student-detail.component.scss',
})
export class StudentDetailComponent {
  private readonly studentsApi = inject(StudentsApiService);
  private readonly setupApi = inject(SetupApiService);
  private readonly enrolmentsApi = inject(EnrolmentsApiService);
  private readonly dialogs = inject(DialogService);
  private readonly couples = inject(CouplesService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly translate = inject(TranslateService);

  /** From the route. */
  readonly id = input.required<string>();
  /** From the address: the tab to open (stats, badges or history); Details without it. */
  readonly tab = input<string>();
  /** From the address: the term of the Statistics tab. */
  readonly term = input<string>();

  protected readonly countKey = countKey;

  /** The tabs, in order; Badges only when the school has achievements on. */
  protected readonly tabs = computed<StudentTab[]>(() =>
    this.session.school()?.achievements
      ? ['details', 'stats', 'badges', 'history']
      : ['details', 'stats', 'history'],
  );
  protected readonly view = linkedSignal<StudentTab>(() => this.tabOf(this.tab()));

  private tabOf(name: string | undefined): StudentTab {
    return this.tabs().find((t) => t === name) ?? 'details';
  }

  protected pickView(tab: string): void {
    const view = this.tabOf(tab);
    if (view === this.view()) return;
    this.view.set(view);
    this.router.navigate([], {
      // The term in the address belongs to the Statistics tab.
      queryParams: { tab: view === 'details' ? null : view, term: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private readonly clock = inject(SchoolClockService);
  private readonly today = this.clock.today;
  protected readonly loaded = loader(
    () => Number(this.id()),
    async (id) => {
      const [student, absences, levels, terms] = await Promise.all([
        this.studentsApi.student(id),
        this.studentsApi.studentAbsences(id),
        // The page works without them.
        this.studentsApi.studentLevels(id).catch(() => ({ styles: [] })),
        this.setupApi.terms().catch(() => []),
      ]);
      return { student: student.data, absences, levels: levels.styles, terms };
    },
  );
  protected readonly student = computed(() => this.loaded.value()?.student ?? null);
  protected readonly absences = computed(() => this.loaded.value()?.absences ?? null);
  protected readonly levels = computed<StyleLevels[]>(() => this.loaded.value()?.levels ?? []);
  /** For the price options of their classes. */
  protected readonly terms = computed<Term[]>(() => this.loaded.value()?.terms ?? []);
  /** An invitation on its way: pressing twice would send two emails. */
  protected readonly inviting = signal(false);
  protected readonly invitedOn = computed(() => {
    const at = this.student()?.invited_at;
    return at
      ? formatDate(isoDateIn(Date.parse(at), this.clock.timezone()), this.language.current())
      : '';
  });
  /** What is running or about to start, and what is over (the History tab). */
  protected readonly split = computed(() =>
    splitHistory(this.student()?.enrolments ?? [], this.absences()?.data ?? [], this.today()),
  );

  protected day(date: string): string {
    return formatDate(date, this.language.current(), { day: 'numeric', month: 'short' });
  }

  protected readonly useRecovery = (input: RecoveryInput) =>
    this.studentsApi.useRecovery(Number(this.id()), input);
  protected readonly undoRecovery = (id: number) => this.studentsApi.undoRecovery(id);

  /** Keeps the absence list, with the recoveries after a change. */
  protected recoveriesChanged(summary: RecoverySummary): void {
    this.loaded.value.update((l) => l && { ...l, absences: { ...l.absences, ...summary } });
  }

  async edit(s: Student): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: 'students.edit',
      fields: STUDENT_FIELDS,
      value: s,
      save: (v: Partial<Student>) => this.studentsApi.updateStudent(s.id, v),
      onlyChanged: true,
    });
    if (saved) await this.loaded.reload();
  }

  async invite(s: Student): Promise<void> {
    this.inviting.set(true);
    try {
      await this.studentsApi.inviteStudent(s.id);
      this.notify.sent('students.inviteSent');
      await this.loaded.reload();
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.inviting.set(false);
    }
  }

  async enrol(s: Student): Promise<void> {
    if (await this.dialogs.open<boolean>(EnrolDialogComponent, s)) {
      this.notify.success('common.saved');
      await this.loaded.reload();
    }
  }

  /** From the class's next date on: classes already held keep the old role. */
  async changeRole(e: Enrolment, role: DanceRole): Promise<void> {
    await this.change(e, { role }, () => this.couples.changeRole(e, role));
  }

  async changePlan(e: Enrolment, price_unit: PriceUnit): Promise<void> {
    await this.change(e, { price_unit }, () => this.enrolmentsApi.changePlan(e.id, price_unit));
  }

  async editDates(e: Enrolment): Promise<void> {
    if (!(await editEnrolmentDates(this.dialogs, this.enrolmentsApi, e))) return;
    this.notify.success('common.saved');
    await this.loaded.reload();
  }

  /** Shows the change at once, so a dropdown goes back to the old value if saving fails. */
  private async change(
    e: Enrolment,
    values: Partial<Enrolment>,
    save: () => Promise<unknown>,
  ): Promise<void> {
    const before = this.student()!;
    const show = (student: Student) => this.loaded.value.update((l) => l && { ...l, student });
    show({
      ...before,
      enrolments: before.enrolments?.map((x) => (x.id === e.id ? { ...x, ...values } : x)),
    });
    try {
      // The manager can still leave a role as it was.
      if ((await save()) === false) {
        show(before);
        return;
      }
      this.notify.success('common.saved');
      await this.loaded.reload();
    } catch (err) {
      show(before);
      this.notify.error(err);
    }
  }

  async editPartner(e: Enrolment): Promise<void> {
    if (!(await this.couples.edit(e, e.class!, this.student()!.name))) return;
    this.notify.success('common.saved');
    await this.loaded.reload();
  }

  /** Asks first, and with a partner whether they leave too; see CouplesService.remove. */
  async remove(e: Enrolment): Promise<void> {
    try {
      const left = await this.couples.remove(e, this.student()!.name);
      if (left?.ended) this.notify.success('enrolments.endedToast');
      if (left) await this.loaded.reload();
    } catch (err) {
      this.notify.error(err);
    }
  }

  /** To another class of the same term, from its next date on. */
  async move(e: Enrolment): Promise<void> {
    const data: MoveDialogData = { enrolment: e, student: this.student()! };
    const moved = await this.dialogs.open<Moved>(MoveDialogComponent, data);
    if (!moved) return;
    const { emails } = moved;
    if (emails && !emails.mail_configured) this.notify.error(null, 'enrolments.movedMailOff');
    else this.notify.success(emails?.sent ? 'enrolments.movedTold' : 'enrolments.moved');
    await this.loaded.reload();
  }

  /** Leaving the school takes them out of their classes; coming back enrols them in none. */
  async setActive(s: Student, active: boolean): Promise<void> {
    if (
      !active &&
      !(await confirm(this.dialogs, {
        title: this.translate.instant('students.deactivateConfirm', { name: s.name }),
        message: 'students.deactivateHelp',
        confirm: 'students.deactivate',
        tone: 'danger',
      }))
    )
      return;
    try {
      await this.studentsApi.updateStudent(s.id, { active });
      this.notify.success(active ? 'students.reactivated' : 'students.deactivated');
      await this.loaded.reload();
    } catch (err) {
      this.notify.error(err);
    }
  }

  /** Their data was deleted: there is no page to show any more. */
  protected gone = () => this.router.navigateByUrl('/manager/students');
}
