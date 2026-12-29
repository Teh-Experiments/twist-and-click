import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { LanguageService } from '../../../../core/language.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import {
  ClassWithCounts,
  DanceRole,
  PriceUnit,
  Student,
  Term,
} from '../../../../core/school.model';
import { loader } from '../../../../shared/loader.utils';
import { formatMoney } from '../../../../shared/money.utils';
import { classPriceOptions, planChoices, priceEach } from '../../../../shared/plan-options.utils';
import { usualRole } from '../../../../shared/usual-role.utils';
import { ROLES, classLabel, currentTerm } from '../../../../shared/labels.utils';
import { LoadFailedComponent } from '../../../../shared/ui/load-failed/load-failed.component';
import { StudentSearchComponent } from '../../../../shared/student-search/student-search.component';
import { SessionService } from '../../../../core/session.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { keyedOptions, optionsFrom } from '../../../../shared/forms/select/select.utils';
import { FullClassComponent } from '../../enrolments/full-class/full-class.component';

/** Adds one student to a class for a term, with their role and, optionally, a partner and their first day. */
@Component({
  selector: 'app-enrol-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [
    FORM,
    HlmButton,
    HlmDialogImports,
    FullClassComponent,
    LoadFailedComponent,
    StudentSearchComponent,
    TranslatePipe,
  ],
  templateUrl: './enrol-dialog.component.html',
  styleUrl: './enrol-dialog.component.scss',
})
export class EnrolDialogComponent {
  protected readonly student = injectDialogData<Student>();
  protected readonly ref = injectDialogRef<boolean>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  private readonly setupApi = inject(SetupApiService);
  private readonly enrolmentsApi = inject(EnrolmentsApiService);
  private readonly studentsApi = inject(StudentsApiService);
  private readonly clock = inject(SchoolClockService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);

  protected readonly roleOptions = keyedOptions(ROLES, 'roles.');
  protected readonly allTerms = loader(
    () => true,
    () => this.setupApi.terms(),
  );
  protected readonly terms = computed<Term[]>(() => this.allTerms.value() ?? []);
  protected readonly termId = signal<number | null>(null);
  protected readonly term = computed(() => this.terms().find((t) => t.id === this.termId()));
  /** The classes of the term chosen: none while they load, so another term's can't be picked. */
  protected readonly overview = loader(
    () => this.termId(),
    async (id) =>
      id ? (await this.enrolmentsApi.termOverview(id)).classes.filter((c) => c.active) : null,
  );
  protected readonly classes = computed<ClassWithCounts[]>(() => this.overview.value() ?? []);
  protected readonly error = signal('');
  protected readonly termOptions = computed(() =>
    optionsFrom(
      this.terms(),
      (t) => t.id,
      (t) => t.name,
    ),
  );
  protected readonly classOptions = computed(() => {
    const lang = this.language.current();
    return optionsFrom(
      this.classes(),
      (c): number | null => c.id,
      (c) => `${classLabel(c, lang)} (${c.room.name})`,
    );
  });

  /** Empty first day: from the start of the term, or from the class's next date once it has started. */
  private readonly model = signal({
    class_id: null as number | null,
    role: null as DanceRole | null,
    starts_on: '',
    /** The term's price option; null for its default. */
    price_unit: null as PriceUnit | null,
  });
  protected readonly form = form(this.model, (p) => required(p.class_id), {
    submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.save()) },
  });
  /** The chosen term's price options: with more than one, the student picks how they pay. */
  protected readonly options = computed(() =>
    classPriceOptions(this.term(), this.form.class_id().value()),
  );
  protected readonly money = (amount: number) =>
    formatMoney(amount, this.session.school()?.currency ?? 'EUR', this.language.current());
  /** Who can come as their partner, in a partnered class. */
  private readonly everyone = loader(
    () => true,
    // The dialog works without a list of partners.
    () => this.studentsApi.students().catch(() => null),
  );
  protected readonly partners = computed(() =>
    (this.everyone.value()?.data ?? []).filter((s) => s.active && s.id !== this.student.id),
  );
  protected readonly partner = signal<Student | null>(null);
  protected readonly selected = computed(() =>
    this.classes().find((c) => c.id === this.form.class_id().value()),
  );

  /** With a partner chosen, the prices are each one's half. */
  private readonly withPartner = computed(
    () => !!this.selected()?.discipline.partnered && !!this.partner(),
  );
  protected readonly planOptions = computed(() =>
    planChoices(this.options(), this.money, this.withPartner()),
  );
  /** The only price there is, when there is nothing to choose. */
  protected readonly onlyPrice = computed(() => {
    const [only, another] = this.options();
    return only && !another
      ? { unit: only.price_unit, amount: priceEach(only, this.withPartner()) }
      : null;
  });

  /** Partnered and no role chosen yet. */
  protected readonly needsRole = computed(
    () => !!this.selected()?.discipline.partnered && !this.model().role,
  );

  constructor() {
    // Each class starts from the student's usual role in its discipline.
    effect(() => {
      const cls = this.selected();
      if (cls)
        this.model.update((m) => ({ ...m, role: usualRole(this.student, cls.discipline.id) }));
    });
    effect(() => {
      const current = currentTerm(this.terms(), this.clock.today());
      if (current) untracked(() => this.selectTerm(current.id));
    });
  }

  protected selectTerm(id: number): void {
    this.termId.set(id);
    this.form.class_id().value.set(null);
    this.form.price_unit().value.set(this.terms().find((t) => t.id === id)?.price_unit ?? null);
  }

  private async save(): Promise<void> {
    const cls = this.selected()!;
    const { role, starts_on, price_unit } = this.model();
    const partner = cls.discipline.partnered ? this.partner() : null;
    await this.enrolmentsApi.enrol({
      user_id: this.student.id,
      dance_class_id: cls.id,
      term_id: this.termId()!,
      role: cls.discipline.partnered ? role : null,
      ...(partner ? { partner: { user_id: partner.id } } : {}),
      ...(starts_on ? { starts_on } : {}),
      ...(this.options().length > 1 ? { price_unit } : {}),
    });
    this.ref.close(true);
  }
}
