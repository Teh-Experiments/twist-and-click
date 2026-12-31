import { Component, computed, inject, signal } from '@angular/core';
import { form, maxLength } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../core/language.service';
import { SessionDetail, TeacherChoice, TeacherEmails } from '../../../../core/school.model';
import { SessionDatesApiService } from '../../../../core/session-dates-api.service';
import { same } from '../../../../shared/changes.utils';
import { formatDate } from '../../../../shared/dates.utils';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { loader } from '../../../../shared/loader.utils';
import { UI } from '../../../../shared/ui.imports';
import { TellBoxComponent } from '../../../../shared/forms/tell-box/tell-box.component';

/**
 * Who teaches one date, instead of the class's usual teachers: accounts, the
 * name of someone without one, or both. Whoever said they can't come starts
 * unticked, and each name says what else that person teaches at that hour.
 * Closes with the server's answer once it is saved.
 */
@Component({
  selector: 'app-teachers-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex min-w-0 flex-col gap-6' },
  imports: [UI, FORM, HlmDialogImports, TellBoxComponent],
  templateUrl: './teachers-dialog.component.html',
  styleUrl: './teachers-dialog.component.scss',
})
export class TeachersDialogComponent {
  protected readonly session = injectDialogData<SessionDetail>();
  protected readonly ref = injectDialogRef<{ emails: TeacherEmails | null }>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  private readonly api = inject(SessionDatesApiService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  protected readonly error = signal('');
  /** The school's teachers, and whether each one can teach it. */
  protected readonly choices = loader(
    () => this.session.id,
    (id) => this.api.teacherChoices(id),
  );
  protected readonly ids = signal<number[]>(this.startingWith());
  /** Others than it opened with. */
  protected readonly ticked = computed(
    () => !same([...this.ids()].sort(), this.startingWith().sort()),
  );
  private readonly model = signal({
    teacher_name: this.session.own_teachers?.guest ?? '',
    note: '',
    notify: true,
  });
  protected readonly form = form(
    this.model,
    (p) => {
      maxLength(p.teacher_name, 120);
      maxLength(p.note, 500);
    },
    {
      submission: {
        action: (f) => sendForm(f, this.error, this.translate, () => this.save()),
      },
    },
  );
  /** Nobody chosen: the way back to the usual teachers is another button. */
  protected readonly empty = computed(
    () => !this.ids().length && !this.model().teacher_name.trim(),
  );

  protected readonly when = computed(() =>
    formatDate(this.session.date, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  );

  protected toggle(id: number, on: boolean): void {
    this.ids.update((ids) => [...ids.filter((i) => i !== id), ...(on ? [id] : [])]);
  }

  /** What stands in the way of a teacher, in words. */
  protected about(t: TeacherChoice): string {
    const say = (key: string, params?: object) => this.translate.instant(key, params) as string;
    return [
      ...(t.away ? [say('session.teachers.away')] : []),
      ...(t.busy ? [say('session.teachers.busy', { class: t.busy })] : []),
    ].join(' · ');
  }

  private startingWith(): number[] {
    const away = this.session.teachers_away.map((a) => a.user_id);
    return this.session.class.teachers.map((t) => t.id).filter((id) => !away.includes(id));
  }

  private async save(): Promise<void> {
    const { teacher_name, note, notify } = this.model();
    this.ref.close(
      await this.api.changeTeachers(this.session.id, {
        teacher_ids: this.ids(),
        teacher_name: teacher_name.trim() || null,
        note: note || null,
        notify,
      }),
    );
  }
}
