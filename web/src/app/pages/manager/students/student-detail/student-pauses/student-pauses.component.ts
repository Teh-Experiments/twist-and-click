import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { actionRunner } from '../../../../../shared/action-runner.utils';
import { TranslateService } from '@ngx-translate/core';
import { EngagementApiService } from '../../../../../core/engagement-api.service';
import { LanguageService } from '../../../../../core/language.service';
import { PauseInput, StudentPause } from '../../../../../core/models/engagement.model';
import { NotifyService } from '../../../../../core/notify.service';
import { SchoolClockService } from '../../../../../core/school-clock.service';
import { confirm } from '../../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatDate } from '../../../../../shared/dates.utils';
import { DialogService } from '../../../../../shared/dialog.service';
import {
  FORM_REMOVE,
  FormDialogField,
  openForm,
} from '../../../../../shared/form-dialog/form-dialog.component';
import { UI } from '../../../../../shared/ui.imports';

const FIELDS: FormDialogField[] = [
  { key: 'starts_on', label: 'pauses.from', type: 'date', required: true },
  { key: 'ends_on', label: 'pauses.until', type: 'date', hint: 'pauses.untilHint' },
  { key: 'reason', label: 'pauses.reason', type: 'text', hint: 'pauses.reasonHint' },
];

/**
 * On a student's page: pauses for an injury or a long trip. On those dates
 * they are off their class lists, their spot opens for others, and nothing
 * counts for or against them (runs of weeks, the absence limit,
 * attendance). No recovery is earned for those classes.
 */
@Component({
  selector: 'app-student-pauses',
  imports: [UI],
  templateUrl: './student-pauses.component.html',
  styleUrl: './student-pauses.component.scss',
})
export class StudentPausesComponent {
  private readonly api = inject(EngagementApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly today = inject(SchoolClockService).today;

  readonly studentId = input.required<number>();
  readonly name = input.required<string>();
  readonly pauses = input<StudentPause[]>([]);
  /** One was added, changed or deleted: the page that holds them is out of date. */
  readonly changed = output<void>();

  protected readonly list = linkedSignal(() => this.pauses());
  private readonly action = actionRunner();

  protected readonly rows = computed(() => {
    const lang = this.language.current();
    const today = this.today();
    const day = (d: string) =>
      formatDate(d, lang, { day: 'numeric', month: 'short', year: 'numeric' });
    return this.list().map((p) => ({
      pause: p,
      dates: p.ends_on
        ? (this.translate.instant('pauses.range', {
            from: day(p.starts_on),
            to: day(p.ends_on),
          }) as string)
        : (this.translate.instant('pauses.openEnded', { from: day(p.starts_on) }) as string),
      now: p.starts_on <= today && (p.ends_on === null || p.ends_on >= today),
      ended: p.ends_on !== null && p.ends_on < today,
    }));
  });

  /** The form's empty fields go to the API as null. */
  private clean(v: PauseInput): PauseInput {
    return { starts_on: v.starts_on, ends_on: v.ends_on || null, reason: v.reason || null };
  }

  async add(): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: this.translate.instant('pauses.add', { name: this.name() }) as string,
      fields: FIELDS,
      value: { starts_on: this.today() },
      save: (v: PauseInput) => this.api.addPause(this.studentId(), this.clean(v)),
    });
    if (saved) this.done(saved.data, null);
  }

  async edit(p: StudentPause): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: 'pauses.edit',
      fields: FIELDS,
      value: { ...p, ends_on: p.ends_on ?? '', reason: p.reason ?? '' },
      save: (v: PauseInput) => this.api.updatePause(p.id, this.clean(v)),
      removeLabel: 'common.delete',
    });
    if (saved === FORM_REMOVE) await this.remove(p);
    else if (saved) this.done(saved.data, p.id);
  }

  private async remove(p: StudentPause): Promise<void> {
    const sure = await confirm(this.dialogs, {
      title: 'pauses.deleteConfirm',
      message: 'pauses.deleteHelp',
      confirm: 'common.delete',
      tone: 'danger',
    });
    if (!sure) return;
    if (!(await this.action.run(() => this.api.removePause(p.id), 'common.deleted'))) return;
    this.list.update((l) => l.filter((x) => x.id !== p.id));
    this.changed.emit();
  }

  private done(pause: StudentPause, replaced: number | null): void {
    this.list.update((l) =>
      [...l.filter((x) => x.id !== replaced), pause].sort((a, b) =>
        b.starts_on.localeCompare(a.starts_on),
      ),
    );
    this.notify.success('common.saved');
    this.changed.emit();
  }
}
