import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../core/language.service';
import { RenewalResult, RenewalStudent, Term } from '../../../../core/school.model';
import { TermChangeApiService } from '../../../../core/term-change-api.service';
import { same } from '../../../../shared/changes.utils';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { loader } from '../../../../shared/loader.utils';
import { ListSkeletonComponent } from '../../../../shared/ui/list-skeleton/list-skeleton.component';
import { LoadFailedComponent } from '../../../../shared/ui/load-failed/load-failed.component';
import { optionsFrom } from '../../../../shared/forms/select/select.utils';
import { classesWithRole, countKey } from '../../../../shared/labels.utils';
import { RenewalGroup, renewalGroups, startsTicked, termBefore } from './renew-dialog.utils';

export interface RenewDialogData {
  /** The term to copy into, and the ones to copy from. */
  target: Term;
  others: Term[];
}

/**
 * Copies enrolments from another term: shows every student it would enrol,
 * with their classes and a tick each, and marks those who are not in the new
 * term yet. Closes with how many enrolments
 * were made and which ones the rules refused.
 */
@Component({
  selector: 'app-renew-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [
    FORM,
    HlmButton,
    HlmDialogImports,
    ListSkeletonComponent,
    LoadFailedComponent,
    TranslatePipe,
  ],
  templateUrl: './renew-dialog.component.html',
  styleUrl: './renew-dialog.component.scss',
})
export class RenewDialogComponent {
  protected readonly data = injectDialogData<RenewDialogData>();
  protected readonly ref = injectDialogRef<RenewalResult>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  private readonly api = inject(TermChangeApiService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  protected readonly options = optionsFrom(
    this.data.others,
    (t): number | null => t.id,
    (t) => t.name,
  );
  private readonly model = signal({
    from: termBefore(this.data.target, this.data.others)?.id ?? null,
  });
  protected readonly preview = loader(
    () => this.model().from,
    async (from) => (from ? this.api.renewable(this.data.target.id, from) : null),
  );
  protected readonly ticked = linkedSignal(() => {
    const preview = this.preview.value();
    return preview ? startsTicked(preview) : new Set<number>();
  });
  /** Others than it proposes for that term. */
  protected readonly changed = computed(() => {
    const preview = this.preview.value();
    return !!preview && !same([...this.ticked()].sort(), [...startsTicked(preview)].sort());
  });
  protected readonly error = signal('');
  protected readonly form = form(this.model, {
    submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.save()) },
  });

  protected readonly groups = computed(() => renewalGroups(this.preview.value()?.students ?? []));
  /** Someone is signed up already and others are not: copying these is a decision. */
  protected readonly warn = computed(
    () => !this.preview.value()?.term_empty && this.groups().some((g) => g.key === 'missing'),
  );
  /** The enrolments the ticked students would get. */
  protected readonly count = computed(() =>
    (this.preview.value()?.students ?? [])
      .filter((s) => this.ticked().has(s.id))
      .reduce((n, s) => n + s.classes.length, 0),
  );
  protected readonly submitKey = computed(() =>
    this.count() ? countKey('enrolments.renewDo', this.count()) : 'enrolments.renewDo.zero',
  );

  protected toggle(students: RenewalStudent[], on: boolean): void {
    this.ticked.update((set) => {
      const next = new Set(set);
      for (const s of students) {
        if (on) next.add(s.id);
        else next.delete(s.id);
      }
      return next;
    });
  }

  protected allTicked(group: RenewalGroup): boolean {
    return group.students.every((s) => this.ticked().has(s.id));
  }

  protected classesOf(s: RenewalStudent): string[] {
    return classesWithRole(s.classes, this.language.current(), (key) =>
      this.translate.instant(key),
    );
  }

  private async save(): Promise<void> {
    const result = await this.api.renew(this.data.target.id, {
      from_term_id: this.model().from!,
      student_ids: [...this.ticked()],
    });
    this.ref.close(result);
  }
}
