import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { form } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { UI } from '../../../../shared/ui.imports';
import { FORM } from '../../../../shared/form.imports';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import {
  ClassWithCounts,
  DanceRole,
  Enrolment,
  PriceUnit,
  Student,
  Term,
} from '../../../../core/school.model';
import { formatMoney, priceUnitOf } from '../../../../shared/money.utils';
import { classPriceOptions, planChoices } from '../../../../shared/plan-options.utils';
import { usualRole } from '../../../../shared/usual-role.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { EnrolmentSpan, changedRole, enrolmentSpan } from '../../../../shared/enrolment.utils';
import { editEnrolmentDates } from '../../../../shared/enrolment-dates.utils';
import { CouplesService } from '../../../../shared/partners/couples.service';
import { currentByStudent } from '../../../../shared/partners/partners.utils';
import { StudentSearchComponent } from '../../../../shared/student-search/student-search.component';
import { loader } from '../../../../shared/loader.utils';
import { ROLES } from '../../../../shared/labels.utils';
import { SessionService } from '../../../../core/session.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { keyedOptions } from '../../../../shared/forms/select/select.utils';
import { avatarClass, initials } from '../../../../shared/student-avatar.utils';
import { actionRunner } from '../../../../shared/action-runner.utils';

/** The stripe at the start of a row, in the role's colour on the balance bar above. */
const ROLE_STRIPE: Record<DanceRole, string> = {
  leader: 'bg-chart-5',
  follower: 'bg-chart-4',
  both: 'bg-muted-foreground/30',
};

/**
 * The students of one class in one term: add, change role, change dates, remove.
 * Each row has the student's initials and, in a partnered class, a stripe in
 * the colour of their role.
 * Someone added after the term has started joins from the class's next date;
 * removing or changing a role mid-term applies from the next date, so the
 * classes already held keep them. Students who left are listed last, faded.
 * To add, search for an active student who is not in the class now (see
 * StudentSearchComponent), and in a partnered class for their partner too.
 */
@Component({
  selector: 'app-roster',
  imports: [UI, FORM, RouterLink, StudentSearchComponent],
  templateUrl: './roster.component.html',
  styleUrl: './roster.component.scss',
})
export class RosterComponent {
  readonly danceClass = input.required<ClassWithCounts>();
  readonly termId = input.required<number>();
  readonly students = input.required<Student[]>();
  /** For its price options: with more than one, each student's is shown and can be changed. */
  readonly term = input<Term>();
  /** Bumped by the page when enrolments changed elsewhere (e.g. copied from another term). */
  readonly version = input(0);
  /** Emitted after any change, so the class counts can be refreshed. */
  readonly changed = output<void>();

  private readonly api = inject(EnrolmentsApiService);
  private readonly notify = inject(NotifyService);
  private readonly action = actionRunner(() => this.roster.reload());
  /** A change is on its way: the next one waits, or it would be lost. */
  protected readonly busy = this.action.busy;
  private readonly dialogs = inject(DialogService);
  private readonly couples = inject(CouplesService);
  private readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;
  private readonly session = inject(SessionService);

  private readonly money = (amount: number) =>
    formatMoney(amount, this.session.school()?.currency ?? 'EUR', this.language.current());
  protected readonly roleOptions = keyedOptions(ROLES, 'roles.');
  protected readonly avatar = avatarClass;
  protected readonly initials = initials;
  protected readonly stripe = ROLE_STRIPE;
  /** The roster of this class and term only: changing either empties it until the new one comes. */
  protected readonly roster = loader(
    () => `${this.danceClass().id}:${this.termId()}`,
    async () => (await this.api.roster(this.danceClass().id, this.termId())).data,
  );
  protected readonly enrolments = computed<Enrolment[]>(() => this.roster.value() ?? []);
  /** Placeholder rows while loading: as many as the class has, at most six. */
  protected readonly placeholders = computed(() =>
    Array.from({ length: Math.min(6, Math.max(1, this.danceClass().counts.total)) }),
  );
  protected readonly partnered = computed(() => this.danceClass().discipline.partnered);
  protected readonly options = computed(() => classPriceOptions(this.term(), this.danceClass().id));
  /** The ways of paying, at the price of someone alone and at each partner's half. */
  protected readonly planOptions = computed(() => planChoices(this.options(), this.money));
  protected readonly planOptionsWithPartner = computed(() =>
    planChoices(this.options(), this.money, true),
  );
  /** Who to add, in their usual role (see usualRole); with a partner too when the manager asks for the second box. */
  protected readonly chosen = signal<Student | null>(null);
  protected readonly addModel = linkedSignal<{ role: DanceRole | null }>(() => {
    const student = this.chosen();
    return { role: student && usualRole(student, this.danceClass().discipline.id) };
  });
  protected readonly addForm = form(this.addModel, {
    submission: { action: async () => void (await this.add()) },
  });
  protected readonly withPartner = signal(false);
  protected readonly partner = signal<Student | null>(null);
  private readonly searches = viewChildren(StudentSearchComponent);

  private readonly current = computed(() => currentByStudent(this.enrolments(), this.today()));
  /** Active students who are not in the class now. */
  protected readonly candidates = computed(() =>
    this.students().filter((s) => s.active && !this.current().has(s.id)),
  );
  /** Anyone else active without a partner here, whether or not they are in the class. */
  protected readonly partnerCandidates = computed(() =>
    this.students().filter(
      (s) => s.active && s.id !== this.chosen()?.id && !this.current().get(s.id)?.partner,
    ),
  );

  protected togglePartner(): void {
    this.withPartner.update((on) => !on);
    this.partner.set(null);
  }

  /** The dates of an enrolment, when it does not cover the whole term. */
  protected span(e: Enrolment): EnrolmentSpan {
    return enrolmentSpan(e, this.language.current(), this.today());
  }

  /** Out of the class, or still in it with another role. */
  protected leftKey(e: Enrolment): string {
    const same = changedRole(e, this.enrolments(), this.today());
    return same ? 'enrolments.changedRole' : 'enrolments.leftOn';
  }

  constructor() {
    let shown: number | undefined;
    effect(() => {
      const version = this.version();
      if (shown !== undefined && shown !== version) void this.roster.reload();
      shown = version;
    });
  }

  async add(): Promise<void> {
    const student = this.chosen();
    const partner = this.withPartner() ? this.partner() : null;
    const role = this.partnered() ? this.addModel().role : null;
    if (!student || (this.withPartner() && !partner) || (this.partnered() && !role)) return;
    const added = await this.change(() =>
      this.api.enrol({
        user_id: student.id,
        dance_class_id: this.danceClass().id,
        term_id: this.termId(),
        role,
        ...(partner ? { partner: { user_id: partner.id } } : {}),
      }),
    );
    // A couple refused (two of the same role, say) can be put right and sent again.
    if (!added && partner) return;
    for (const search of this.searches()) search.clear();
    this.withPartner.set(false);
  }

  async changeRole(e: Enrolment, role: DanceRole): Promise<void> {
    await this.choose(e, { role }, () => this.couples.changeRole(e, role));
  }

  protected async editPartner(e: Enrolment): Promise<void> {
    if (await this.couples.edit(e, this.danceClass(), e.student!.name)) {
      this.changed.emit();
      await this.roster.reload();
    }
  }

  /** The option a student pays: theirs if the term still offers it, else the default. */
  protected planOf(e: Enrolment): PriceUnit | undefined {
    return priceUnitOf(e, this.term());
  }

  async changePlan(e: Enrolment, unit: PriceUnit): Promise<void> {
    await this.choose(e, { price_unit: unit }, () => this.api.changePlan(e.id, unit));
  }

  /** Shows the choice at once, so its dropdown goes back when it is refused or taken back. */
  private async choose(
    e: Enrolment,
    values: Partial<Enrolment>,
    save: () => Promise<unknown>,
  ): Promise<void> {
    const show = (shown: Partial<Enrolment>) =>
      this.roster.value.update((all) => all?.map((x) => (x.id === e.id ? { ...x, ...shown } : x)));
    const putBack = () => show({ role: e.role, price_unit: e.price_unit });
    show(values);
    await this.change(async () => {
      try {
        if ((await save()) === false) putBack();
      } catch (err) {
        putBack();
        throw err;
      }
    });
  }

  /** Asks first; see CouplesService.remove. */
  async remove(e: Enrolment): Promise<void> {
    await this.change(async () => {
      const left = await this.couples.remove(e, e.student?.name ?? '');
      if (left?.ended) this.notify.success('enrolments.endedToast');
    });
  }

  /** Correct the first and last day, e.g. someone who joined a week before being added. */
  async editDates(e: Enrolment): Promise<void> {
    if (await editEnrolmentDates(this.dialogs, this.api, e)) {
      this.changed.emit();
      await this.roster.reload();
    }
  }

  /** Changes something in the class; the lists around it count again when it worked. */
  private async change(what: () => Promise<unknown>): Promise<boolean> {
    const done = await this.action.run(what);
    if (done) this.changed.emit();
    return done;
  }
}
