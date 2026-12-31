import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { Room } from '../../../../core/school.model';
import { ManagerEventsService } from '../../../../core/manager-events.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import {
  FORM_REMOVE,
  FormDialogField,
  openForm,
} from '../../../../shared/form-dialog/form-dialog.component';
import { countKey, weeklyStart } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { RecordListComponent } from '../../../../shared/record-list/record-list.component';
import { MeterComponent } from '../../../../shared/ui/meter/meter.component';
import { UI } from '../../../../shared/ui.imports';
import { hoursLabel } from '../setup-records.utils';

const FIELDS: FormDialogField[] = [
  { key: 'name', label: 'setup.name', type: 'text', required: true },
  { key: 'capacity', label: 'setup.room.capacity', type: 'number' },
  { key: 'active', label: 'setup.active', type: 'checkbox' },
];

/** The rooms, each with how many it holds and how it is used: its classes, hours and fullest class. */
@Component({
  selector: 'app-rooms-tab',
  imports: [UI, RouterLink, MeterComponent, RecordListComponent],
  templateUrl: './rooms-tab.component.html',
  styleUrl: './rooms-tab.component.scss',
})
export class RoomsTabComponent {
  private readonly api = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly events = inject(ManagerEventsService);
  private readonly action = actionRunner(() => this.reload());

  protected readonly rooms = loader(() => this.api.roomUsage());

  protected readonly tint = disciplineTint;
  protected readonly count = countKey;
  protected readonly hours = hoursLabel;

  protected classLabel(c: { weekday: number; starts_at: string }): string {
    return weeklyStart(c, this.language.current());
  }

  async add(): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: 'setup.room.add',
      fields: FIELDS,
      value: { active: true },
      save: (v: Partial<Room>) => this.api.createRoom(v),
    });
    if (saved) await this.saved();
  }

  async edit(room: Room): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: 'setup.room.edit',
      fields: FIELDS,
      value: room,
      save: (v: Partial<Room>) => this.api.updateRoom(room.id, v),
      onlyChanged: true,
      removeLabel: 'common.delete',
    });
    if (saved === FORM_REMOVE) await this.remove(room);
    else if (saved) await this.saved();
  }

  private async remove(room: Room): Promise<void> {
    if (!(await confirm(this.dialogs, { title: 'setup.room.deleteConfirm', tone: 'danger' })))
      return;
    await this.action.run(() => this.api.deleteRoom(room.id), 'common.deleted');
  }

  private async saved(): Promise<void> {
    this.notify.success('common.saved');
    await this.reload();
  }

  /** The events say the name of their room. */
  private async reload(): Promise<void> {
    this.events.invalidate();
    await this.rooms.reload();
  }
}
