import { Component, computed, effect, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../core/language.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import {
  ClassWithCounts,
  DanceRole,
  Enrolment,
  SentEmails,
  Student,
} from '../../../../core/school.model';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { isEnded } from '../../../../shared/enrolment.utils';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { keyedOptions, optionsFrom } from '../../../../shared/forms/select/select.utils';
import { ROLES, classLabel } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { LoadFailedComponent } from '../../../../shared/ui/load-failed/load-failed.component';
import { usualRole } from '../../../../shared/usual-role.utils';
import { FullClassComponent } from '../../enrolments/full-class/full-class.component';
import { TellBoxComponent } from '../../../../shared/forms/tell-box/tell-box.component';

export interface MoveDialogData {
  /** The class they leave. */
  enrolment: Enrolment;
  student: Student;
}

/** What the dialog closes with: the email that went out, null when they are not told. */
export interface Moved {
  emails: SentEmails | null;
}

/**
 * Moves a student from one class to another of the same term, from its next
 * date on: out of one and into the other in one step, keeping how they pay.
 * When they are in the old class in later terms too, those move as well
 * unless unticked, and they get an email, unless unticked too.
 */
@Component({
  selector: 'app-move-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [
    FORM,
    FullClassComponent,
    HlmButton,
    HlmDialogImports,
    LoadFailedComponent,
    TranslatePipe,
    TellBoxComponent,
  ],
  templateUrl: './move-dialog.component.html',
  styleUrl: './move-dialog.component.scss',
})
export class MoveDialogComponent {
  protected readonly data = injectDialogData<MoveDialogData>();
  protected readonly ref = injectDialogRef<Moved>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  private readonly api = inject(EnrolmentsApiService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);

  protected readonly from = this.data.enrolment;
  protected readonly roleOptions = keyedOptions(ROLES, 'roles.');
  protected readonly error = signal('');
  /** The classes of the term they could go to: the ones they are not in. */
  protected readonly classes = loader(async () => {
    const taken = (this.data.student.enrolments ?? [])
      .filter((e) => e.term_id === this.from.term_id && !isEnded(e, this.clock.today()))
      .map((e) => e.dance_class_id);
    const { classes } = await this.api.termOverview(this.from.term_id);
    return classes.filter(
      (c) => c.active && c.id !== this.from.dance_class_id && !taken.includes(c.id),
    );
  });
  protected readonly classOptions = computed(() =>
    optionsFrom(
      this.classes.value() ?? [],
      (c): number | null => c.id,
      (c) => this.nameOf(c),
    ),
  );
  /** The later terms where they are in the same class, such as "abr – jun 2027". */
  protected readonly laterTerms = (this.data.student.enrolments ?? [])
    .filter(
      (e) =>
        e.dance_class_id === this.from.dance_class_id &&
        !!e.term &&
        !!this.from.term &&
        e.term.starts_on > this.from.term.ends_on,
    )
    .map((e) => e.term!.name)
    .join(', ');

  private readonly model = signal({
    class_id: null as number | null,
    role: null as DanceRole | null,
    later: !!this.laterTerms,
    notify: true,
  });
  protected readonly selected = computed(() =>
    this.classes.value()?.find((c) => c.id === this.model().class_id),
  );
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.class_id);
      required(p.role, { when: () => !!this.selected()?.discipline.partnered });
    },
    { submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.save()) } },
  );

  constructor() {
    // The role is the one they had in the old class, or their usual one when it had none.
    effect(() => {
      const cls = this.selected();
      const role = this.from.role ?? (cls ? usualRole(this.data.student, cls.discipline.id) : null);
      this.model.update((m) => ({ ...m, role }));
    });
  }

  protected nameOf(c: Pick<ClassWithCounts, 'weekday' | 'starts_at' | 'discipline' | 'level'>) {
    return classLabel(c, this.language.current());
  }

  private async save(): Promise<void> {
    const cls = this.selected()!;
    const { role, later, notify } = this.model();
    const { emails } = await this.api.move(this.from.id, {
      dance_class_id: cls.id,
      role: cls.discipline.partnered ? role : null,
      later_terms: later,
      notify,
    });
    this.ref.close({ emails });
  }
}
