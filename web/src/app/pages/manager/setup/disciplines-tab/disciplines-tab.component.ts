import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, inject } from '@angular/core';
import { NotifyService } from '../../../../core/notify.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { Discipline, Level } from '../../../../core/school.model';
import { askFirst } from '../../../../shared/confirm-dialog/ask-first.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import {
  FORM_REMOVE,
  FormDialogField,
  openForm,
} from '../../../../shared/form-dialog/form-dialog.component';
import { countKey } from '../../../../shared/labels.utils';
import { autoColour, disciplineTint } from '../../../../shared/discipline-colour.utils';
import { NewLevelComponent } from './new-level/new-level.component';
import { UI } from '../../../../shared/ui.imports';
import { loader } from '../../../../shared/loader.utils';
import { actionRunner } from '../../../../shared/action-runner.utils';

/** The discipline form; the colour field shows the automatic colour of a discipline that has one. */
const disciplineFields = (id?: number): FormDialogField[] => [
  { key: 'name', label: 'setup.name', type: 'text', required: true },
  {
    key: 'partnered',
    label: 'setup.discipline.type',
    type: 'select',
    required: true,
    options: [
      { value: true, label: 'setup.discipline.partnered' },
      { value: false, label: 'setup.discipline.individual' },
    ],
  },
  {
    key: 'colour',
    label: 'setup.discipline.colour',
    type: 'colour',
    auto: id === undefined ? null : autoColour(id),
    hint: 'setup.discipline.colourHint',
  },
  { key: 'active', label: 'setup.active', type: 'checkbox' },
];

/**
 * Disciplines, each with its levels from easiest to hardest (drag to reorder),
 * and how many weekly classes and students each has now. Click a discipline or a
 * level to edit it; Delete is inside that form. Each discipline's colour, chosen
 * there or automatic, tints its classes on every page.
 */
@Component({
  selector: 'app-disciplines-tab',
  imports: [UI, DragDropModule, NewLevelComponent],
  templateUrl: './disciplines-tab.component.html',
  styleUrl: './disciplines-tab.component.scss',
})
export class DisciplinesTabComponent {
  /** The colour each discipline gets across the app. */
  protected readonly tint = disciplineTint;
  protected readonly count = countKey;

  private readonly api = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly action = actionRunner(() => this.disciplines.reload());

  protected readonly disciplines = loader(() => this.api.disciplineUsage());

  async addDiscipline(): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: 'setup.discipline.add',
      fields: disciplineFields(),
      value: { partnered: true, active: true, colour: null },
      save: (v: Partial<Discipline>) => this.api.createDiscipline(v),
    });
    if (saved) await this.saved();
  }

  async editDiscipline(d: Discipline): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: 'setup.discipline.edit',
      fields: disciplineFields(d.id),
      value: d,
      save: (v: Partial<Discipline>) =>
        askFirst(
          this.dialogs,
          { title: 'timetable.busyTitle', confirm: 'timetable.busyConfirm', tone: 'default' },
          (yes) => this.api.updateDiscipline(d.id, v, yes),
        ),
      onlyChanged: true,
      removeLabel: 'common.delete',
    });
    if (saved === FORM_REMOVE) await this.deleteDiscipline(d);
    else if (saved) await this.saved();
  }

  async deleteDiscipline(d: Discipline): Promise<void> {
    if (!(await confirm(this.dialogs, { title: 'setup.discipline.deleteConfirm', tone: 'danger' })))
      return;
    await this.action.run(() => this.api.deleteDiscipline(d.id), 'common.deleted');
  }

  async renameLevel(l: Level): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: 'setup.level.edit',
      fields: [{ key: 'name', label: 'setup.name', type: 'text', required: true }],
      value: l,
      save: (v: { name: string }) => this.api.updateLevel(l.id, v.name),
      removeLabel: 'common.delete',
    });
    if (saved === FORM_REMOVE) await this.deleteLevel(l);
    else if (saved) await this.saved();
  }

  async deleteLevel(l: Level): Promise<void> {
    if (!(await confirm(this.dialogs, { title: 'setup.level.deleteConfirm', tone: 'danger' })))
      return;
    await this.action.run(() => this.api.deleteLevel(l.id), 'common.deleted');
  }

  private async saved(): Promise<void> {
    this.notify.success('common.saved');
    await this.disciplines.reload();
  }

  async reorder(d: Discipline, event: CdkDragDrop<Level[]>): Promise<void> {
    if (event.previousIndex === event.currentIndex) return;
    const levels = [...d.levels];
    moveItemInArray(levels, event.previousIndex, event.currentIndex);
    // Show the new order at once, then save it.
    this.disciplines.value.update((all) => all?.map((x) => (x.id === d.id ? { ...x, levels } : x)));
    await this.action.run(
      () =>
        this.api.reorderLevels(
          d.id,
          levels.map((l) => l.id),
        ),
      'setup.level.reordered',
    );
  }
}
