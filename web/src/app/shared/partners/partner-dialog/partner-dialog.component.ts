import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { CouplesApiService } from '../../../core/couples-api.service';
import { errorMessage } from '../../../core/notify.service';
import { StudentsApiService } from '../../../core/students-api.service';
import { EnrolmentsApiService } from '../../../core/enrolments-api.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { DanceRole, Enrolment, Student, ClassSummary } from '../../../core/school.model';
import { holdDialogWhile, injectDialogData, injectDialogRef } from '../../dialog.service';
import { FORM } from '../../form.imports';
import { sendForm } from '../../forms/form-errors.utils';
import { keyedOptions } from '../../forms/select/select.utils';
import { ROLES, className } from '../../labels.utils';
import { StudentSearchComponent } from '../../student-search/student-search.component';
import { currentByStudent, partnerRole, rolesFit } from '../partners.utils';

export interface PartnerDialogData {
  enrolment: Enrolment;
  danceClass: ClassSummary;
  /** The student's name. */
  name: string;
}

/**
 * A student's partner in one class. Without one: any active student can be
 * chosen; someone already in the class is only linked, and anyone else is
 * enrolled too, in the role that goes with the student's. With one: swap
 * their roles, or unlink them (both stay in the class). Closes with true
 * after a change.
 */
@Component({
  selector: 'app-partner-dialog',
  host: { class: 'flex flex-col gap-6' },
  imports: [FORM, HlmButton, HlmDialogImports, NgIcon, StudentSearchComponent, TranslatePipe],
  templateUrl: './partner-dialog.component.html',
  styleUrl: './partner-dialog.component.scss',
})
export class PartnerDialogComponent implements OnInit {
  protected readonly data = injectDialogData<PartnerDialogData>();
  protected readonly ref = injectDialogRef<boolean>();
  protected readonly held = holdDialogWhile(() => this.busy() || this.form().submitting());
  private readonly studentsApi = inject(StudentsApiService);
  private readonly enrolmentsApi = inject(EnrolmentsApiService);
  private readonly couples = inject(CouplesApiService);
  private readonly translate = inject(TranslateService);
  private readonly today = inject(SchoolClockService).today;

  protected readonly current = this.data.enrolment.partner ?? null;
  protected readonly className = className(this.data.danceClass);
  protected readonly error = signal('');
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  private readonly students = signal<Student[]>([]);
  private readonly roster = signal<Map<number, Enrolment>>(new Map());

  protected readonly roleOptions = keyedOptions(
    ROLES.filter((r) => rolesFit(r, this.data.enrolment.role)),
    'roles.',
  );
  private readonly model = signal({
    partner: null as Student | null,
    role: partnerRole(this.data.enrolment.role) as DanceRole,
  });
  protected readonly form = form(this.model, (p) => required(p.partner), {
    submission: {
      action: (f) => sendForm(f, this.error, this.translate, () => this.save()),
    },
  });

  /** Active students without a partner in this class. */
  protected readonly choices = computed(() =>
    this.students().filter(
      (s) => s.active && s.id !== this.data.enrolment.user_id && !this.roster().get(s.id)?.partner,
    ),
  );
  protected readonly picked = computed(() => this.model().partner);
  /** The picked student's enrolment, when they are already in the class. */
  protected readonly inClass = computed(() => this.roster().get(this.picked()?.id ?? 0));
  /** Both in the class in the same role: one has to change first. */
  protected readonly clash = computed(() => {
    const theirs = this.inClass();
    return !!theirs && !rolesFit(theirs.role, this.data.enrolment.role);
  });

  async ngOnInit(): Promise<void> {
    if (this.current) {
      this.loaded.set(true);
      return;
    }
    const { dance_class_id, term_id } = this.data.enrolment;
    try {
      const [students, roster] = await Promise.all([
        this.studentsApi.list(),
        this.enrolmentsApi.roster(dance_class_id, term_id),
      ]);
      this.students.set(students.data);
      this.roster.set(currentByStudent(roster.data, this.today()));
    } catch (err) {
      this.error.set(errorMessage(err, this.translate));
    }
    this.loaded.set(true);
  }

  private async save(): Promise<void> {
    const partner = this.picked()!;
    const { user_id, dance_class_id, term_id, role } = this.data.enrolment;
    if (this.inClass()) {
      await this.couples.link({ dance_class_id, term_id, user_id, partner_id: partner.id });
    } else {
      // The student stays as they are; the partner is enrolled and linked.
      await this.enrolmentsApi.enrol({
        user_id,
        dance_class_id,
        term_id,
        role,
        partner: { user_id: partner.id, role: this.model().role },
      });
    }
    this.ref.close(true);
  }

  protected swap(): Promise<void> {
    return this.run(() => this.couples.swapRoles(this.current!.couple_id));
  }

  protected unlink(): Promise<void> {
    return this.run(() => this.couples.unlink(this.current!.couple_id));
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.ref.close(true);
    } catch (err) {
      this.error.set(errorMessage(err, this.translate));
    } finally {
      this.busy.set(false);
    }
  }
}
