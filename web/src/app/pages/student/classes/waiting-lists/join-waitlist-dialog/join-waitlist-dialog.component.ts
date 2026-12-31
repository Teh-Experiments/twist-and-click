import { Component, computed, inject, effect, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../../core/language.service';
import { DanceRole, FullClass } from '../../../../../core/school.model';
import { StudentApiService } from '../../../../../core/student-api.service';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../../shared/dialog.service';
import { FORM } from '../../../../../shared/form.imports';
import { sendForm } from '../../../../../shared/forms/form-errors.utils';
import { keyedOptions, optionsFrom } from '../../../../../shared/forms/select/select.utils';
import { ROLES, classLabel } from '../../../../../shared/labels.utils';

/**
 * Which full class the student wants to wait for and, in a partnered one, in
 * which of the roles with no place left: the one they last had in that
 * discipline, at first. Closes with
 * true once they are on the list.
 */
@Component({
  selector: 'app-join-waitlist-dialog',
  host: { class: 'flex min-w-0 flex-col gap-6' },
  imports: [FORM, HlmButton, HlmDialogImports, TranslatePipe],
  templateUrl: './join-waitlist-dialog.component.html',
  styleUrl: './join-waitlist-dialog.component.scss',
})
export class JoinWaitlistDialogComponent {
  private readonly api = inject(StudentApiService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly full = injectDialogData<{ full: FullClass[] }>().full;
  protected readonly ref = injectDialogRef<boolean>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());

  protected readonly classOptions = optionsFrom(
    this.full,
    (f): number | null => f.class.id,
    (f) => classLabel(f.class, this.language.current()),
  );
  /** With only one full class there is nothing to choose. */
  private readonly model = signal({
    class_id: this.full.length === 1 ? this.full[0].class.id : null,
    role: null as DanceRole | null,
  });
  private readonly picked = computed(() => this.model().class_id);
  private readonly chosen = computed(() => this.full.find((f) => f.class.id === this.picked()));
  protected readonly partnered = computed(() => !!this.chosen()?.class.discipline.partnered);

  protected readonly roleOptions = computed(() =>
    keyedOptions(
      ROLES.filter((r) => this.chosen()?.roles.includes(r)),
      'roles.',
    ),
  );
  /** The other role, when only one is full: they could join in it without waiting. */
  protected readonly open = computed(() => {
    const roles = this.chosen()?.roles ?? [];
    if (roles.length !== 1) return null;
    return roles[0] === 'leader' ? 'follower' : 'leader';
  });

  protected readonly error = signal('');
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.class_id);
      required(p.role, { when: () => this.partnered() });
    },
    { submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.save()) } },
  );

  constructor() {
    // Each class starts from the role they last had in its discipline.
    effect(() => {
      const role = this.chosen()?.role ?? null;
      this.model.update((m) => ({ ...m, role }));
    });
  }

  private async save(): Promise<void> {
    const { class_id, role } = this.model();
    await this.api.joinWaitlist({ dance_class_id: class_id!, role });
    this.ref.close(true);
  }
}
