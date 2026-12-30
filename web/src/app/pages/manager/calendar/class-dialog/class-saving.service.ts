import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { ClassesApiService, SavedClass } from '../../../../core/classes-api.service';
import { NotifyService } from '../../../../core/notify.service';
import { DanceClass, DanceClassInput } from '../../../../core/school.model';
import { ChangeImpact, askFirst } from '../../../../shared/confirm-dialog/ask-first.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { countKey } from '../../../../shared/labels.utils';
import { sayTold } from '../../../../shared/told.utils';

/** Dates that go with people's notices, spots or visitors, or students who leave, are worth a warning, like dates changed on their own; two classes at one hour may be on purpose. */
const beforeSaving = (impact: ChangeImpact) =>
  impact.absences || impact.spots || impact.visitors || impact.changed || impact.students
    ? { title: 'timetable.removesTitle', confirm: 'timetable.removesConfirm' }
    : {
        title: 'timetable.busyTitle',
        confirm: 'timetable.busyConfirm',
        tone: 'default' as const,
      };

/**
 * Saves a weekly class and says what happened, with the emails sent. Each
 * method answers false when the person stops at a question.
 */
@Injectable({ providedIn: 'root' })
export class ClassSavingService {
  private readonly api = inject(ClassesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);

  async create(value: DanceClassInput): Promise<boolean> {
    const saved = await askFirst(this.dialogs, beforeSaving, (yes) =>
      this.api.create(yes ? { ...value, confirm: true } : value),
    );
    if (saved === false) return false;
    this.notify.success('common.saved');
    return true;
  }

  async update(id: number, value: Partial<DanceClassInput>): Promise<boolean> {
    return this.asking((yes) => this.api.update(id, yes ? { ...value, confirm: true } : value));
  }

  /** Takes back the change waiting for its day, telling the class if wanted. */
  async cancelChange(c: DanceClass): Promise<boolean> {
    const answer = await openForm(this.dialogs, {
      title: 'timetable.changeRemoveTitle',
      fields: [
        {
          key: 'notify',
          label: 'timetable.changeRemoveNotify',
          type: 'checkbox',
          hint: 'timetable.changeRemoveHelp',
        },
      ],
      value: { notify: true },
      submitLabel: 'timetable.changeRemove',
      cancelLabel: 'timetable.changeKeep',
      save: async (v: { notify: boolean }) => v,
    });
    if (!answer) return false;
    return this.asking((yes) =>
      this.api.cancelChange(c.id, { notify: !!answer.notify, confirm: yes }),
    );
  }

  async remove(id: number): Promise<boolean> {
    const ok = await confirm(this.dialogs, {
      title: 'timetable.deleteConfirm',
      message: 'timetable.deleteHelp',
      tone: 'danger',
    });
    if (!ok) return false;
    // Asks again when it has students, saying what goes with it.
    const question = { title: 'timetable.deleteConfirm', confirm: 'common.delete' };
    const removed = await askFirst(this.dialogs, question, (yes) => this.api.remove(id, yes));
    if (removed === false) return false;
    this.notify.success('common.deleted');
    return true;
  }

  /** Saves; what the API asks first (dates with notices that go, people with two classes at once) is shown before. */
  private async asking(save: (confirmed: boolean) => Promise<SavedClass>): Promise<boolean> {
    const saved = await askFirst(this.dialogs, beforeSaving, save);
    if (saved) this.report(saved);
    return !!saved;
  }

  private report({ emails, spots_freed: freed, today_at: at }: SavedClass): void {
    sayTold(this.notify, this.translate, 'timetable.saved', emails);
    if (at) this.notify.success('timetable.todayStays', { at });
    if (freed) this.notify.success(countKey('calendar.spotsFreed', freed), { n: freed });
  }
}
