import { Component, computed, inject, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../core/language.service';
import { errorMessage } from '../../../../core/notify.service';
import { RenewalPreview, RenewalResult, RenewalStudent, Term } from '../../../../core/school.model';
import { TermChangeApiService } from '../../../../core/term-change-api.service';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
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
  imports: [FORM, HlmButton, HlmDialogImports, TranslatePipe],
  templateUrl: './renew-dialog.component.html',
  styleUrl: './renew-dialog.component.scss',
})
export class RenewDialogComponent {
  protected readonly data = injectDialogData<RenewDialogData>();
  protected readonly ref = injectDialogRef<RenewalResult>();
  protected readonly held = holdDialogWhile(() => this.busy());
  private readonly api = inject(TermChangeApiService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  protected readonly options = optionsFrom(
    this.data.others,
    (t) => t.id,
    (t) => t.name,
  );
  protected readonly from = signal<number | null>(null);
  protected readonly preview = signal<RenewalPreview | null>(null);
  protected readonly ticked = signal<Set<number>>(new Set());
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly groups = computed(() => renewalGroups(this.preview()?.students ?? []));
  /** Someone is signed up already and others are not: copying these is a decision. */
  protected readonly warn = computed(
    () => !this.preview()?.term_empty && this.groups().some((g) => g.key === 'missing'),
  );
  /** The enrolments the ticked students would get. */
  protected readonly count = computed(() =>
    (this.preview()?.students ?? [])
      .filter((s) => this.ticked().has(s.id))
      .reduce((n, s) => n + s.classes.length, 0),
  );
  protected readonly submitKey = computed(() =>
    this.count() ? countKey('enrolments.renewDo', this.count()) : 'enrolments.renewDo.zero',
  );

  constructor() {
    const first = termBefore(this.data.target, this.data.others);
    if (first) void this.choose(first.id);
  }

  protected async choose(id: number): Promise<void> {
    this.from.set(id);
    this.preview.set(null);
    this.error.set('');
    try {
      const preview = await this.api.renewable(this.data.target.id, id);
      if (this.from() !== id) return;
      this.ticked.set(startsTicked(preview));
      this.preview.set(preview);
    } catch (err) {
      if (this.from() === id) this.error.set(errorMessage(err, this.translate));
    }
  }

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

  protected async save(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await this.api.renew(this.data.target.id, {
        from_term_id: this.from()!,
        student_ids: [...this.ticked()],
      });
      this.ref.close(result);
    } catch (err) {
      this.error.set(errorMessage(err, this.translate));
    } finally {
      this.busy.set(false);
    }
  }
}
