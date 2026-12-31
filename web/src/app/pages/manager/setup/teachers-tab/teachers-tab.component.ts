import { Component, computed, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SessionService } from '../../../../core/session.service';
import { StaffApiService } from '../../../../core/staff-api.service';
import { Teacher, TeacherInput, TeacherList } from '../../../../core/school.model';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { FormDialogField, openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { formatDate } from '../../../../shared/dates.utils';
import { countKey, weeklyStart } from '../../../../shared/labels.utils';
import { ErasePersonComponent } from '../../../../shared/erase-person/erase-person.component';
import { TwoFactorOffComponent } from '../../../../shared/two-factor-off/two-factor-off.component';
import { UI } from '../../../../shared/ui.imports';
import { loader } from '../../../../shared/loader.utils';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { AccountStatusComponent } from '../../../../shared/account-status/account-status.component';

const FIELDS: FormDialogField[] = [
  { key: 'name', label: 'setup.name', type: 'text', required: true },
  { key: 'email', label: 'auth.email', type: 'email', required: true, hint: 'teachers.emailHint' },
  { key: 'phone', label: 'students.phone', type: 'tel' },
  {
    key: 'teacher_scope',
    label: 'teachers.scope',
    type: 'select',
    required: true,
    options: [
      { value: 'assigned', label: 'teachers.scopeAssigned' },
      { value: 'all', label: 'teachers.scopeAll' },
    ],
    hint: 'teachers.scopeHint',
  },
];

/**
 * School > Teachers: the teacher accounts. Each logs in to see the class
 * calendar, all of it or only their classes as chosen here, and to mark who
 * didn't come. Classes get their teachers in the class form. The names typed
 * on classes before there were accounts are listed under the teachers, each
 * with a button that makes it an account taking over those classes.
 */
@Component({
  selector: 'app-teachers-tab',
  imports: [AccountStatusComponent, UI, TwoFactorOffComponent, ErasePersonComponent],
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './teachers-tab.component.html',
  styleUrl: './teachers-tab.component.scss',
})
export class TeachersTabComponent {
  private readonly api = inject(StaffApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly session = inject(SessionService);
  private readonly action = actionRunner(() => this.teachers.reload());
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  protected readonly teachers = loader(() => this.api.teachers());
  protected readonly list = computed<TeacherList>(
    () => this.teachers.value() ?? { data: [], old_names: [] },
  );

  protected readonly busy = this.action.busy;
  protected readonly countKey = countKey;

  protected classLabel(c: Teacher['classes'][number]): string {
    return `${weeklyStart(c, this.language.current())} · ${c.name}`;
  }

  /** A new teacher, or one made from an old name (then taking over its classes). */
  async add(fromName?: string): Promise<void> {
    if (this.session.demo()) return this.notify.info('demo.noNewPeople');
    const res = await openForm(this.dialogs, {
      title: fromName ? 'teachers.fromName' : 'teachers.add',
      fields: FIELDS,
      value: { name: fromName ?? '', teacher_scope: 'assigned' },
      save: (v: TeacherInput) => this.api.createTeacher({ ...v, from_name: fromName ?? null }),
    });
    if (!res) return;
    if (res.invitation_sent === false) this.notify.failed('teachers.inviteFailed');
    else this.notify.success('managers.invited');
    await this.teachers.reload();
  }

  async edit(t: Teacher): Promise<void> {
    const res = await openForm(this.dialogs, {
      title: 'teachers.edit',
      fields: FIELDS,
      value: t,
      save: (v: Partial<TeacherInput>) => this.api.updateTeacher(t.id, v),
      onlyChanged: true,
    });
    if (!res) return;
    this.notify.success('common.saved');
    await this.teachers.reload();
  }

  async setActive(t: Teacher, active: boolean): Promise<void> {
    if (
      !active &&
      !(await confirm(this.dialogs, {
        title: this.translate.instant('teachers.deactivateConfirm', { name: t.name }),
        message: this.leaving(t),
        confirm: 'managers.deactivate',
        tone: 'danger',
      }))
    )
      return;
    await this.action.run(() => this.api.updateTeacher(t.id, { active }), 'common.saved');
  }

  /** What deactivating does, with the days they were going to take over a class from others. */
  private leaving(t: Teacher): string {
    const lang = this.language.current();
    const days = t.covers.map((d) => formatDate(d, lang, { day: 'numeric', month: 'long' }));
    const help = this.translate.instant('teachers.deactivateHelp');
    if (!days.length) return help;
    const back = this.translate.instant('teachers.deactivateCovers', {
      days: new Intl.ListFormat(lang).format(days),
    });
    return `${help} ${back}`;
  }

  async invite(t: Teacher): Promise<void> {
    if (await this.action.run(() => this.api.inviteTeacher(t.id)))
      this.notify.sent('managers.invited');
  }
}
