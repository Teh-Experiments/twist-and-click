import { Component, computed, inject, signal } from '@angular/core';
import { applyEach, form, max, maxLength, min, required, validate } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../core/language.service';
import { ClassLimitInput, ClassSummary, Term, TermInput } from '../../../../core/school.model';
import { NotifyService } from '../../../../core/notify.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { changesOf } from '../../../../shared/changes.utils';
import { askFirst } from '../../../../shared/confirm-dialog/ask-first.utils';
import { REMOVED, dialogAction } from '../../../../shared/dialog-action.utils';
import {
  DialogService,
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { keyedOptions } from '../../../../shared/forms/select/select.utils';
import { className, countKey, weeklyStart } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { LoadFailedComponent } from '../../../../shared/ui/load-failed/load-failed.component';

interface TermDialogData {
  /** The one to edit; none for a new one. */
  term?: Term;
  /** What a new one starts with. */
  value?: Partial<Term>;
  /** Asks, and deletes the one being edited. */
  remove?: () => Promise<boolean>;
}

const PERIODS = ['monthly', 'bimonthly', 'quarterly'] as const;

/**
 * A term's name, dates and length and, folded under them, how many students
 * each class takes in it (empty: what its room holds). A new term starts with
 * the numbers of the latest one. Closes with the saved term, or REMOVED
 * once it is deleted.
 */
@Component({
  selector: 'app-term-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [FORM, HlmButton, HlmDialogImports, LoadFailedComponent, NgIcon, TranslatePipe],
  templateUrl: './term-dialog.component.html',
  styleUrl: './term-dialog.component.scss',
})
export class TermDialogComponent {
  protected readonly data = injectDialogData<TermDialogData>();
  protected readonly ref = injectDialogRef<Term | typeof REMOVED>();
  protected readonly held = holdDialogWhile(() => this.removing.busy() || this.form().submitting());
  private readonly api = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  protected readonly countKey = countKey;
  protected readonly periods = keyedOptions(PERIODS, 'setup.term.periods.');
  protected readonly error = signal('');
  private readonly removing = dialogAction(this.error);
  /** The list of classes is unfolded. */
  protected readonly unfolded = signal(false);

  private readonly before = this.start();
  private readonly model = signal({ ...this.before, limits: [] as ClassLimitInput[] });
  /** The classes with their numbers as saved. The form can be sent without them: they stay as they are. */
  protected readonly limits = loader(async () => {
    const { data } = await this.api.classLimits(this.data.term?.id);
    const limits = data.map((l) => ({
      dance_class_id: l.class.id,
      max_students: l.max_students,
    }));
    this.model.update((m) => ({ ...m, limits }));
    return data;
  });
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.name);
      maxLength(p.name, 80);
      required(p.starts_on);
      required(p.ends_on);
      required(p.period);
      applyEach(p.limits, (l) => {
        min(l.max_students, 1);
        max(l.max_students, 1000);
        validate(l.max_students, ({ value }) =>
          Number.isInteger(value() ?? 1) ? null : { kind: 'whole' },
        );
      });
    },
    {
      submission: {
        action: (f) => sendForm(f, this.error, this.translate, () => this.save()),
        // The form then goes to what is missing, which can be in the folded list.
        onInvalid: () => {
          if (this.form.limits().errorSummary().length) this.unfolded.set(true);
        },
      },
    },
  );

  /** How many classes have a number of their own. */
  protected readonly own = computed(
    () => this.model().limits.filter((l) => l.max_students !== null).length,
  );

  protected label(c: ClassSummary): string {
    return className(c);
  }

  protected when(c: ClassSummary): string {
    return `${weeklyStart(c, this.language.current())} · ${c.room.name}`;
  }

  private start(): Pick<Term, 'name' | 'starts_on' | 'ends_on' | 'period'> {
    const from = this.data.term ?? this.data.value;
    return {
      name: from?.name ?? '',
      starts_on: from?.starts_on ?? '',
      ends_on: from?.ends_on ?? '',
      period: from?.period ?? 'quarterly',
    };
  }

  /** All of a new term; of one there is, only what changed, so nothing someone else saved meanwhile is undone. */
  private toSave(): TermInput {
    const { limits: rows, ...term } = this.model();
    // Plain rows: the form tags each row for tracking.
    const limits = rows.map(({ dance_class_id, max_students }) => ({
      dance_class_id,
      max_students,
    }));
    if (!this.data.term) return this.limits.value() ? { ...term, limits } : term;
    const saved = this.limits.value() ?? [];
    const changed = limits.filter((l, i) => l.max_students !== saved[i].max_students);
    return { ...changesOf(term, this.before), ...(changed.length ? { limits: changed } : {}) };
  }

  protected remove(action: () => Promise<boolean>): Promise<void> {
    return this.removing.run(action, () => this.ref.close(REMOVED));
  }

  private async save(): Promise<void> {
    const term = this.toSave();
    const { id } = this.data.term ?? {};
    // Changing one asks first when students would lose something.
    const saved = await (id
      ? askFirst(
          this.dialogs,
          { title: 'timetable.removesTitle', confirm: 'timetable.removesConfirm' },
          (yes) => this.api.updateTerm(id, yes ? { ...term, confirm: true } : term),
        )
      : this.api.createTerm(term));
    if (!saved) return;
    this.notify.success('common.saved');
    this.ref.close(saved);
  }
}

/** Opens the dialog; resolves with the saved term, REMOVED, or undefined if cancelled. */
export function openTerm(
  dialogs: DialogService,
  data: TermDialogData,
): Promise<Term | typeof REMOVED | undefined> {
  return dialogs.open(TermDialogComponent, data);
}
