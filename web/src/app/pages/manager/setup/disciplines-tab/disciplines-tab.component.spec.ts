import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { autoColour } from '../../../../shared/discipline-colour.utils';
import { FormDialogData } from '../../../../shared/form-dialog/form-dialog.component';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SetupApiService } from '../../../../core/setup-api.service';
import { Level } from '../../../../core/school.model';
import { discipline } from '../../../../../testing/fixtures';
import {
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../../testing/providers';
import { FORM_REMOVE } from '../../../../shared/form-dialog/form-dialog.component';
import { DisciplinesTabComponent } from './disciplines-tab.component';

describe('DisciplinesTabComponent', () => {
  async function render(
    dialogs = mockDialogs(),
    disciplines = vi
      .fn()
      .mockResolvedValue([
        discipline(),
        discipline({ id: 2, name: 'Solo jazz', partnered: false, active: false, levels: [] }),
      ]),
  ) {
    const api = mockService(SetupApiService, {
      disciplineUsage: disciplines,
      createDiscipline: UNUSED,
      updateDiscipline: UNUSED,
      deleteDiscipline: {},
      createLevel: UNUSED,
      updateLevel: UNUSED,
      deleteLevel: {},
      reorderLevels: [],
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [DisciplinesTabComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(DisciplinesTabComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      page: fixture.componentInstance,
    };
  }

  it('lists the disciplines with their levels', async () => {
    const { el } = await render();
    expect(textOf(el)).toContain('Lindy Hop');
    expect(textOf(el)).toContain('Intermediate');
    expect(textOf(el)).toContain('Solo jazz');
  });

  it('shows how many classes and students each discipline and level has', async () => {
    const lindy = discipline({ classes_count: 6, students_count: 1 });
    lindy.levels = [{ ...lindy.levels[0], students_count: 1 }, lindy.levels[1]];
    const { el } = await render(mockDialogs(), vi.fn().mockResolvedValue([lindy]));
    const text = textOf(el);
    expect(text).toContain('setup.discipline.classes.other');
    expect(text).toContain('setup.discipline.students.one');
    const levels = [...el.querySelectorAll('[data-testid=level-students]')].map((e) =>
      e.textContent?.trim(),
    );
    expect(levels).toEqual(['setup.level.students.one', 'setup.level.students.other']);
  });

  it('adds and edits disciplines', async () => {
    const dialogs = formDialogs({ name: 'Balboa' }, { name: 'Lindy' });
    const { fixture, el, api } = await render(dialogs);
    clickButton(el, 'setup.discipline.add');
    await settle(fixture);
    expect(api.createDiscipline).toHaveBeenCalledWith({ name: 'Balboa' });
    clickButton(el, 'common.edit: Lindy Hop');
    await settle(fixture);
    expect(api.updateDiscipline).toHaveBeenCalledWith(1, { name: 'Lindy' }, false);
    expect(api.disciplineUsage).toHaveBeenCalledTimes(3);
    // The colour field: automatic for a new discipline, showing its own automatic colour on edit.
    const colourField = (call: number) =>
      (dialogs.mock.open.mock.calls[call][1] as FormDialogData<unknown>).fields.find(
        (f) => f.key === 'colour',
      );
    expect(colourField(0)).toMatchObject({ type: 'colour', auto: null });
    expect(colourField(1)).toMatchObject({ type: 'colour', auto: autoColour(1) });
    expect((dialogs.mock.open.mock.calls[0][1] as FormDialogData<unknown>).value).toMatchObject({
      colour: null,
    });
  });

  it('asks before a style whose students have no role gets partners', async () => {
    const asked = new HttpErrorResponse({
      status: 409,
      error: { message: '2 without a role', confirm_required: true, impact: {} },
    });
    const dialogs = formDialogs({ partnered: true }, true);
    const { page, api } = await render(dialogs);
    api.updateDiscipline.mockRejectedValueOnce(asked);
    await page.editDiscipline(discipline());
    expect(dialogs.mock.open.mock.calls[1][1]).toMatchObject({ message: '2 without a role' });
    expect(api.updateDiscipline).toHaveBeenLastCalledWith(1, { partnered: true }, true);
  });

  it("tints each discipline's icon with its chosen or automatic colour", async () => {
    const { el } = await render(formDialogs());
    const icons = [...el.querySelectorAll<HTMLElement>('[data-testid="discipline"] .tint')];
    expect(icons[0].style.getPropertyValue('--tint')).toBe(autoColour(1));
  });

  it('leaves things alone when a form is cancelled', async () => {
    const { page, api } = await render(formDialogs(undefined, undefined, undefined));
    await page.addDiscipline();
    await page.editDiscipline(discipline());
    await page.renameLevel(discipline().levels[0]);
    expect(api.disciplineUsage).toHaveBeenCalledTimes(1);
  });

  it('deletes a discipline or a level after asking', async () => {
    // Delete is inside the edit form, then a confirmation.
    const { fixture, el, api, notify } = await render(
      mockDialogs(FORM_REMOVE, false, FORM_REMOVE, true, FORM_REMOVE, true),
    );
    clickButton(el, 'common.edit: Lindy Hop');
    await settle(fixture);
    expect(api.deleteDiscipline).not.toHaveBeenCalled();
    clickButton(el, 'common.edit: Lindy Hop');
    await settle(fixture);
    expect(api.deleteDiscipline).toHaveBeenCalledWith(1);
    clickButton(el, 'common.edit: Beginners');
    await settle(fixture);
    expect(api.deleteLevel).toHaveBeenCalledWith(3);
    expect(notify.success).toHaveBeenCalledWith('common.deleted');
  });

  it('keeps a level when the manager says no', async () => {
    const { page, api } = await render(mockDialogs(false));
    await page.deleteLevel(discipline().levels[0]);
    expect(api.deleteLevel).not.toHaveBeenCalled();
  });

  it('renames a level', async () => {
    const { fixture, el, api } = await render(formDialogs({ name: 'Starters' }));
    clickButton(el, 'common.edit: Beginners');
    await settle(fixture);
    expect(api.updateLevel).toHaveBeenCalledWith(3, 'Starters');
  });

  it('adds a level and reloads the list', async () => {
    const { fixture, el, api } = await render();
    api.disciplineUsage.mockClear();
    const input = el.querySelector<HTMLInputElement>('app-new-level input')!;
    input.value = 'Advanced';
    input.dispatchEvent(new Event('input'));
    el.querySelector('app-new-level form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(api.createLevel).toHaveBeenCalledWith(1, 'Advanced');
    expect(api.disciplineUsage).toHaveBeenCalled();
  });

  it('saves the new order of levels', async () => {
    const { page, api, notify } = await render();
    const drop = (previousIndex: number, currentIndex: number) =>
      ({ previousIndex, currentIndex }) as CdkDragDrop<Level[]>;
    await page.reorder(discipline(), drop(1, 1));
    expect(api.reorderLevels).not.toHaveBeenCalled();
    await page.reorder(discipline(), drop(1, 0));
    expect(api.reorderLevels).toHaveBeenCalledWith(1, [5, 3]);
    expect(notify.success).toHaveBeenCalledWith('setup.level.reordered');
  });

  it('reports a failed load', async () => {
    const { el } = await render(mockDialogs(), vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('common.loadFailed');
  });
});
