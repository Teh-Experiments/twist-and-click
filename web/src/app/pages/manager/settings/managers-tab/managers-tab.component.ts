import { Component, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { NotifyService } from '../../../../core/notify.service';
import { SessionService } from '../../../../core/session.service';
import { StaffApiService } from '../../../../core/staff-api.service';
import { Manager } from '../../../../core/school.model';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { ErasePersonComponent } from '../../../../shared/erase-person/erase-person.component';
import { UI } from '../../../../shared/ui.imports';
import { loader } from '../../../../shared/loader.utils';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { AccountStatusComponent } from '../../../../shared/account-status/account-status.component';

/**
 * Settings > Managers: who runs the school in the app. A manager invites
 * another by email, with their own password; managers are deactivated, never deleted, and nobody can
 * deactivate themselves.
 */
@Component({
  selector: 'app-managers-tab',
  imports: [AccountStatusComponent, UI, ErasePersonComponent],
  templateUrl: './managers-tab.component.html',
  styleUrl: './managers-tab.component.scss',
})
export class ManagersTabComponent {
  private readonly api = inject(StaffApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly session = inject(SessionService);
  private readonly translate = inject(TranslateService);
  private readonly action = actionRunner(() => this.managers.reload());
  protected readonly busy = this.action.busy;

  protected readonly managers = loader(async () => (await this.api.managers()).data);

  async add(): Promise<void> {
    if (this.session.demo()) return this.notify.info('demo.noNewPeople');
    const res = await openForm(this.dialogs, {
      title: 'managers.add',
      fields: [
        { key: 'name', label: 'setup.name', type: 'text', required: true },
        {
          key: 'email',
          label: 'auth.email',
          type: 'email',
          required: true,
          hint: 'managers.addHint',
        },
        {
          key: 'current_password',
          label: 'managers.yourPassword',
          type: 'password',
          required: true,
          hint: 'managers.passwordHint',
        },
      ],
      save: (v: { name: string; email: string; current_password: string }) =>
        this.api.createManager(v),
    });
    if (!res) return;
    if (!res.invitation_sent) this.notify.failed('managers.inviteFailed');
    else this.notify.success('managers.invited');
    await this.managers.reload();
  }

  async setActive(m: Manager, active: boolean): Promise<void> {
    if (
      !active &&
      !(await confirm(this.dialogs, {
        title: this.translate.instant('managers.deactivateConfirm', { name: m.name }),
        message: 'managers.deactivateHelp',
        confirm: 'managers.deactivate',
        tone: 'danger',
      }))
    )
      return;
    await this.action.run(() => this.api.updateManager(m.id, { active }), 'common.saved');
  }

  async invite(m: Manager): Promise<void> {
    if (await this.action.run(() => this.api.inviteManager(m.id)))
      this.notify.sent('managers.invited');
  }
}
