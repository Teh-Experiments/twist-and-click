import { TestBed } from '@angular/core/testing';
import { BadgesApiService, SchoolBadgeList } from '../../../../core/badges-api.service';
import { SchoolBadge } from '../../../../core/models/achievements.model';
import { ClassesApiService } from '../../../../core/classes-api.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import { REMOVED } from '../../../../shared/dialog-action.utils';
import { danceClass, student, studentList } from '../../../../../testing/fixtures';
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
  StandIns,
} from '../../../../../testing/providers';
import { BadgesTabComponent } from './badges-tab.component';

describe('BadgesTabComponent', () => {
  const award = (id: number, name: string, note: string | null = null) => ({
    id,
    student: { id: 100 + id, name },
    note,
    awarded_on: '2027-01-10',
  });
  const month: SchoolBadge = {
    id: 1,
    name: 'Student of the month',
    description: 'For the one who lifts the class',
    icon: 'star',
    tone: 'peach',
    awards_count: 1,
    awards: [award(1, 'Ana', 'Great energy')],
  };
  const crewAwards = Array.from({ length: 10 }, (_, i) => award(10 + i, `Student ${i}`));
  const crew: SchoolBadge = {
    id: 2,
    name: 'Festival crew',
    description: null,
    icon: 'rocket',
    tone: 'sky',
    awards_count: 10,
    awards: crewAwards.slice(0, 8),
  };
  const LIST: SchoolBadgeList = {
    figures: { enabled: true, students: 25, earned_lately: 12, on_a_run: 9 },
    icons: ['star', 'rocket'],
    tones: ['brand', 'peach'],
    badges: [month, crew],
  };

  async function render(dialogs = mockDialogs(), list: StandIns<BadgesApiService>['list'] = LIST) {
    const api = mockService(BadgesApiService, {
      list,
      create: month,
      update: month,
      remove: UNUSED,
      award: { awarded: 3 },
      removeAward: UNUSED,
      awards: { data: crewAwards },
    });
    const classes = mockService(ClassesApiService, {
      list: [danceClass(), danceClass({ id: 11, active: false })],
    });
    const students = mockService(StudentsApiService, {
      list: studentList([student(), student({ id: 2, name: 'Gone', active: false })]),
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [BadgesTabComponent],
      providers: [
        provideTestApp(),
        api.provider,
        classes.provider,
        students.provider,
        notify.provider,
        dialogs.provider,
      ],
    });
    const fixture = TestBed.createComponent(BadgesTabComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll<HTMLElement>('[data-testid=school-badge]')];
    return {
      fixture,
      el,
      rows,
      api: api.mock,
      classes: classes.mock,
      students: students.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  it('shows two figures and each badge with who has it', async () => {
    const { el, rows, fixture } = await render();
    const figures = textOf(el.querySelector<HTMLElement>('[data-testid=figures]')!);
    expect(figures).toMatch(/12\s*\/\s*25\s*badges.manage.earnedLately/);
    expect(figures).toMatch(/9\s*\/\s*25\s*badges.manage.onARun/);

    expect(textOf(rows()[0])).toContain('Student of the month');
    expect(textOf(rows()[0])).toContain('For the one who lifts the class');
    expect(textOf(rows()[0])).toContain('badges.manage.times.one');
    expect(textOf(rows()[0])).toContain('Ana · 10 ene');
    expect(rows()[0].querySelector('app-badge')!.className).toContain('tone-peach');

    // Ten awards: the list sends eight, the rest are asked for on demand.
    expect(rows()[1].querySelectorAll('[data-testid=award]').length).toBe(8);
    expect(textOf(rows()[1])).toContain('badges.manage.times.other');
    rows()[1].querySelector<HTMLElement>('[data-testid=show-all]')!.click();
    await settle(fixture);
    expect(rows()[1].querySelectorAll('[data-testid=award]').length).toBe(10);
    clickButton(rows()[1], 'common.showFewer');
    await settle(fixture);
    expect(rows()[1].querySelectorAll('[data-testid=award]').length).toBe(8);
    expect(rows()[0].querySelector('[data-testid=show-all]')).toBeNull();
  });

  it('keeps an opened badge open after a change', async () => {
    const { rows, fixture, api, notify } = await render();
    rows()[1].querySelector<HTMLElement>('[data-testid=show-all]')!.click();
    await settle(fixture);

    await fixture.componentInstance['loaded'].reload();
    fixture.detectChanges();
    expect(api.awards).toHaveBeenCalledTimes(2);
    expect(rows()[1].querySelectorAll('[data-testid=award]').length).toBe(10);
    expect(notify.error).not.toHaveBeenCalled();
  });

  it('reports a failure to open a badge', async () => {
    const { rows, fixture, api, notify } = await render();
    api.awards.mockRejectedValueOnce(new Error('down'));
    rows()[1].querySelector<HTMLElement>('[data-testid=show-all]')!.click();
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(rows()[1].querySelectorAll('[data-testid=award]').length).toBe(8);
  });

  it('says so when achievements are off or there are no badges, and reports a failed load', async () => {
    const off = await render(mockDialogs(), {
      ...LIST,
      figures: { ...LIST.figures, enabled: false },
      badges: [],
    });
    expect(textOf(off.el)).toContain('badges.manage.off');
    expect(textOf(off.el)).toContain('badges.manage.empty');
    expect(off.el.querySelector('[data-testid=figures]')).toBeNull();

    TestBed.resetTestingModule();
    const failed = await render(mockDialogs(), vi.fn().mockRejectedValue(new Error('down')));
    expect(textOf(failed.el)).toContain('common.loadFailed');
  });

  it('makes a badge and changes one', async () => {
    const value = { name: 'Crew', description: '', icon: 'rocket', tone: 'brand' };
    const { fixture, el, api, notify, dialogs } = await render(formDialogs(value, value));
    clickButton(el, 'badges.manage.add');
    await settle(fixture);
    expect(api.create).toHaveBeenCalledWith({ ...value, description: null });
    const fields = dialogs.open.mock.calls[0][1].fields;
    expect(fields[2].options).toEqual([
      { value: 'star', label: 'badges.icons.star', icon: 'iconoirStar' },
      { value: 'rocket', label: 'badges.icons.rocket', icon: 'iconoirRocket' },
    ]);
    expect(fields[3].options[0]).toEqual({
      value: 'brand',
      label: 'badges.tones.brand',
      tone: 'brand',
    });
    expect(dialogs.open.mock.calls[0][1].value).toEqual({ icon: 'star', tone: 'brand' });

    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(api.update).toHaveBeenCalledWith(1, { ...value, description: null });
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  it('deletes a badge only after confirming', async () => {
    const { fixture, el, api } = await render(mockDialogs(REMOVED, false, REMOVED, true));
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();

    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith(1);
  });

  it('gives a badge to a whole class or to one student, with a note', async () => {
    const { fixture, el, api, notify, dialogs } = await render(
      formDialogs({ to: 10, note: 'Well done' }, { to: student(), note: '' }, undefined),
    );
    clickButton(el, 'badges.manage.toClass');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1].fields[0].options).toEqual([
      { value: 10, label: 'Mar 19:00 · Lindy Hop Beginners' },
    ]);
    expect(api.award).toHaveBeenCalledWith(1, { class_id: 10, note: 'Well done' });
    expect(notify.success).toHaveBeenCalledWith('badges.manage.given');

    api.award.mockResolvedValue({ awarded: 0 });
    clickButton(el, 'badges.manage.toStudent');
    await settle(fixture);
    expect(dialogs.open.mock.calls[1][1].fields[0]).toMatchObject({
      type: 'student',
      students: [student()],
    });
    expect(api.award).toHaveBeenLastCalledWith(1, { student_ids: [20], note: null });
    expect(notify.failed).toHaveBeenCalledWith('badges.manage.nobody');

    // Closing the form gives nothing.
    clickButton(el, 'badges.manage.toStudent');
    await settle(fixture);
    expect(api.award).toHaveBeenCalledTimes(2);
  });

  it('opens one form for a double click', async () => {
    const { fixture, el, dialogs } = await render();
    clickButton(el, 'badges.manage.toClass');
    clickButton(el, 'badges.manage.toClass');
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledTimes(1);
  });

  it('says when there is nobody to give it to, or the lists cannot be loaded', async () => {
    const { fixture, el, classes, students, notify, dialogs } = await render();
    classes.list.mockResolvedValue([]);
    clickButton(el, 'badges.manage.toClass');
    await settle(fixture);
    expect(notify.failed).toHaveBeenCalledWith('badges.manage.none.class');

    students.list.mockRejectedValue(new Error('down'));
    clickButton(el, 'badges.manage.toStudent');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);
    expect(dialogs.open).not.toHaveBeenCalled();
  });

  it('takes an award back after confirming, and reports a failure', async () => {
    const { fixture, rows, api, notify, dialogs } = await render(mockDialogs(false, true, true));
    const takeBack = () =>
      rows()[0].querySelector<HTMLElement>('[data-testid=award] button')!.click();
    takeBack();
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1].title).toBe('badges.manage.takeBackConfirm');
    expect(api.removeAward).not.toHaveBeenCalled();

    takeBack();
    await settle(fixture);
    expect(api.removeAward).toHaveBeenCalledWith(1);
    expect(notify.success).toHaveBeenCalledWith('common.saved');

    api.removeAward.mockRejectedValue(new Error('down'));
    takeBack();
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });
});
