import { Component, inject, input, output } from '@angular/core';
import { NotifyService } from '../../../../core/notify.service';
import { TeacherSessionDetail } from '../../../../core/school.model';
import { TeacherApiService } from '../../../../core/teacher-api.service';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { UI } from '../../../../shared/ui.imports';
import { actionRunner } from '../../../../shared/action-runner.utils';

/**
 * "I can't teach this class", for a teacher of it before it starts: tells
 * the managers, with an optional note. Once sent it says so, whether the
 * school has sorted it out, and offers to take it back, unless someone else
 * teaches it already.
 */
@Component({
  selector: 'app-cannot-teach',
  imports: [UI],
  host: { class: 'block' },
  templateUrl: './cannot-teach.component.html',
  styleUrl: './cannot-teach.component.scss',
})
export class CannotTeachComponent {
  private readonly api = inject(TeacherApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);

  readonly session = input.required<TeacherSessionDetail>();
  readonly changed = output<void>();
  private readonly action = actionRunner(() => this.changed.emit());
  protected readonly busy = this.action.busy;

  async tell(): Promise<void> {
    const sent = await openForm(this.dialogs, {
      title: 'teacher.cannotTitle',
      fields: [
        { key: 'note', label: 'teacher.cannotNote', type: 'text', hint: 'teacher.cannotHelp' },
      ],
      submitLabel: 'teacher.cannotSend',
      save: (v: { note: string }) => this.api.cannotTeach(this.session().id, v.note || null),
    });
    if (!sent) return;
    this.notify.success('teacher.cannotSent');
    this.changed.emit();
  }

  async takeBack(): Promise<void> {
    const ok = await confirm(this.dialogs, {
      title: 'teacher.canTitle',
      message: 'teacher.canHelp',
      confirm: 'teacher.can',
    });
    if (!ok) return;
    await this.action.run(() => this.api.canTeach(this.session().id), 'teacher.canSent');
  }
}
