import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ClassesApiService } from '../../../../core/classes-api.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { StaffApiService } from '../../../../core/staff-api.service';
import { danceClass, discipline, room } from '../../../../../testing/fixtures';
import { teacher } from '../../../../../testing/teacher.fixtures';
import {
  choose,
  clickButton,
  formDialogs,
  mockNotify,
  mockService,
  provideDialog,
  fill,
  provideTestApp,
  settle,
  submit,
  textOf,
  UNUSED,
  StandIns,
} from '../../../../../testing/providers';
import { ClassDialogComponent, ClassDialogData } from './class-dialog.component';

describe('ClassDialogComponent', () => {
  const blues = discipline({
    id: 2,
    name: 'Blues',
    levels: [{ id: 8, discipline_id: 2, name: 'Open', position: 1 }],
  });

  async function render(
    data: ClassDialogData,
    answers: unknown[] = [],
    teachers?: StandIns<StaffApiService>['teachers'],
    choices: Partial<StandIns<SetupApiService>> = {},
  ) {
    const school = mockService(StaffApiService, teachers ? { teachers } : {});
    const api = mockService(ClassesApiService, {
      create: UNUSED,
      update: { data: UNUSED, emails: null, spots_freed: 0, today_at: null },
      remove: {},
      reach: { students: 12, mail_configured: true },
      cancelChange: { data: UNUSED, emails: null, spots_freed: 0, today_at: null },
    });
    const dialog = provideDialog(data);
    const setup = mockService(SetupApiService, {
      disciplines: [discipline(), blues],
      rooms: [room()],
      ...choices,
    });
    TestBed.configureTestingModule({
      imports: [ClassDialogComponent],
      providers: [
        provideTestApp(),
        school.provider,
        setup.provider,
        api.provider,
        mockNotify().provider,
        formDialogs(...answers).provider,
        dialog.providers,
      ],
    });
    const fixture = TestBed.createComponent(ClassDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, api: api.mock, ref: dialog.ref };
  }

  it('says that it changes the class every week', async () => {
    const created = await render({});
    expect(textOf(created.el.querySelector('[data-testid="every-week"]')!)).toContain(
      'timetable.newEveryWeek',
    );
    TestBed.resetTestingModule();
    const edited = await render({ danceClass: danceClass() });
    expect(textOf(edited.el.querySelector('[data-testid="every-week"]')!)).toContain(
      'timetable.everyWeek',
    );
  });

  it('creates a class in the first room by default', async () => {
    const { fixture, el, api, ref } = await render({ defaults: { weekday: 3 } });
    choose(el, '#cd-discipline', 'Lindy Hop');
    fixture.detectChanges();
    choose(el, '#cd-level', 'Beginners');
    submit(el);
    await settle(fixture);
    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({
        discipline_id: 1,
        level_id: 3,
        room_id: 4,
        weekday: 3,
        starts_at: '19:00',
      }),
    );
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  /** The teacher dropdown's items, which open in an overlay outside the dialog. */
  async function openTeachers(
    fixture: { detectChanges(): void; whenStable(): Promise<unknown> },
    el: HTMLElement,
  ) {
    const items = () => [
      ...document.querySelectorAll<HTMLElement>('[data-testid="teacher-menu"] button'),
    ];
    // The menu stays open while ticking, and a second click on the field closes it.
    if (!items().length) {
      el.querySelector<HTMLButtonElement>('#cd-teachers')!.click();
      await settle(fixture);
    }
    return items();
  }

  it('gives the class teacher accounts from a dropdown, which take the place of a name only', async () => {
    const list = vi.fn().mockResolvedValue({
      data: [
        teacher(),
        teacher({ id: 41, name: 'Jorge' }),
        teacher({ id: 42, name: 'Gone', active: false }),
      ],
      old_names: [],
    });
    const { fixture, el, api } = await render(
      { danceClass: danceClass({ teacher_name: 'Marta', teachers: [] }) },
      [],
      list,
    );
    const trigger = el.querySelector<HTMLButtonElement>('#cd-teachers')!;
    expect(textOf(trigger)).toContain('timetable.chooseTeachers');
    expect(el.querySelector<HTMLInputElement>('#cd-teacher')!.value).toBe('Marta');

    const items = await openTeachers(fixture, el);
    expect(items.map((i) => textOf(i).trim())).toEqual(['Lucía Paz', 'Jorge']);
    items[1].click();
    await settle(fixture);
    items[0].click();
    await settle(fixture);
    expect(textOf(trigger)).toContain('Lucía Paz, Jorge');
    expect(el.querySelector('#cd-teacher')).toBeNull();
    submit(el);
    await settle(fixture);
    expect(api.update).toHaveBeenCalledWith(10, { teacher_ids: [41, 40], notify: true });
    // The new ones are told unless unticked.
    el.querySelector<HTMLElement>('#cd-notify-teachers')!.click();
    await settle(fixture);
    submit(el);
    await settle(fixture);
    expect(api.update).toHaveBeenLastCalledWith(10, { teacher_ids: [41, 40], notify: false });
    // With a new hour, one tick is about both.
    fill(el, '#cd-start', '20:00');
    await settle(fixture);
    expect(el.querySelector('#cd-notify-teachers')).toBeNull();
    fill(el, '#cd-start', '19:00');

    const again = await openTeachers(fixture, el);
    again[1].click();
    again[0].click();
    await settle(fixture);
    submit(el);
    await settle(fixture);
    // As the class was: nothing to change, and nobody to tell.
    expect(el.querySelector('#cd-notify-teachers')).toBeNull();
    expect(api.update).toHaveBeenLastCalledWith(10, {});
  });

  it('keeps an inactive teacher the class has, and says when there are no accounts', async () => {
    const gone = teacher({ id: 42, name: 'Gone', active: false });
    const withGone = await render(
      { danceClass: danceClass({ teachers: [{ id: 42, name: 'Gone' }] }) },
      [],
      vi.fn().mockResolvedValue({ data: [gone], old_names: [] }),
    );
    expect(textOf(withGone.el.querySelector('#cd-teachers')!)).toContain('Gone');
    TestBed.resetTestingModule();
    const none = await render({}, [], vi.fn().mockResolvedValue({ data: [], old_names: [] }));
    expect(textOf(none.el)).toContain('timetable.noTeachers');
    expect(none.el.querySelector('#cd-teachers')).toBeNull();
  });

  it('leaves the teachers alone when they could not be loaded', async () => {
    const { fixture, el, api } = await render(
      { danceClass: danceClass() },
      [],
      vi.fn().mockRejectedValue(new Error('x')),
    );
    expect(textOf(el)).toContain('common.loadFailed');
    submit(el);
    await settle(fixture);
    expect(api.update.mock.calls[0][1]).not.toHaveProperty('teacher_ids');
  });

  it('sends only what was changed, so what someone else saved meanwhile stays', async () => {
    const { fixture, el, api } = await render(
      { danceClass: danceClass({ teachers: [{ id: 40, name: 'Lucía Paz' }] }) },
      [],
      vi.fn().mockResolvedValue({ data: [teacher()], old_names: [] }),
    );
    submit(el);
    await settle(fixture);
    expect(api.update).toHaveBeenLastCalledWith(10, {});
    fill(el, '#cd-duration', '75');
    submit(el);
    await settle(fixture);
    const from = el.querySelector<HTMLInputElement>('#cd-from')!.value;
    expect(api.update).toHaveBeenLastCalledWith(10, { duration_minutes: 75, from, notify: true });
  });

  it('needs a discipline and a level', async () => {
    const { fixture, el, api } = await render({});
    submit(el);
    await settle(fixture);
    expect(api.create).not.toHaveBeenCalled();
  });

  it('edits a class, and clears the level when the discipline changes', async () => {
    const { fixture, el, api } = await render({ danceClass: danceClass({ teacher_name: null }) });
    expect(el.querySelector<HTMLInputElement>('#cd-teacher')!.value).toBe('');
    choose(el, '#cd-discipline', 'Blues');
    fixture.detectChanges();
    submit(el);
    await settle(fixture);
    expect(api.update).not.toHaveBeenCalled();
    choose(el, '#cd-level', 'Open');
    submit(el);
    await settle(fixture);
    expect(api.update).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ discipline_id: 2, level_id: 8 }),
    );
  });

  it('keeps the level when the discipline stays the same', async () => {
    const { fixture, el, api } = await render({ danceClass: danceClass() });
    choose(el, '#cd-discipline', 'Lindy Hop');
    submit(el);
    await settle(fixture);
    expect(api.update).toHaveBeenCalledWith(10, {});
  });

  it('deletes a class after asking', async () => {
    const { fixture, el, api, ref } = await render({ danceClass: danceClass() }, [false, true]);
    clickButton(el, 'common.delete');
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();
    clickButton(el, 'common.delete');
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith(10, false);
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('asks before a change removes dates with notices, and saves once confirmed', async () => {
    const conflict = new HttpErrorResponse({
      status: 409,
      error: {
        message: 'Removes 3 dates',
        confirm_required: true,
        impact: { absences: 3, spots: 0, busy: 0 },
      },
    });
    const { fixture, el, api, ref } = await render({ danceClass: danceClass() }, [false, true]);
    api.update.mockRejectedValueOnce(conflict).mockRejectedValueOnce(conflict);
    submit(el);
    await settle(fixture);
    expect(ref.close).not.toHaveBeenCalled();
    expect(api.update).toHaveBeenCalledTimes(1);
    submit(el);
    await settle(fixture);
    expect(api.update).toHaveBeenLastCalledWith(10, expect.objectContaining({ confirm: true }));
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('shows other conflicts as errors', async () => {
    const { fixture, el, api } = await render({ danceClass: danceClass() });
    api.update.mockRejectedValue(
      new HttpErrorResponse({ status: 409, error: { message: 'Something else' } }),
    );
    submit(el);
    await settle(fixture);
    expect(textOf(el)).toContain('Something else');
  });

  it('shows why saving failed', async () => {
    const { fixture, el, api } = await render({ danceClass: danceClass() });
    api.update.mockRejectedValue(
      new HttpErrorResponse({
        status: 422,
        error: { message: 'x', errors: { room_id: ['Room busy'] } },
      }),
    );
    submit(el);
    await settle(fixture);
    expect(textOf(el)).toContain('Room busy');
  });

  it('tells the class about a new day, unless unticked, from the date chosen', async () => {
    const { fixture, el, api, ref } = await render({
      danceClass: danceClass({ starts_on: '2999-02-01' }),
    });
    const from = el.querySelector<HTMLInputElement>('#cd-from')!;
    expect(from.value).toBe('2999-02-01');
    submit(el);
    await settle(fixture);
    expect(api.update.mock.calls[0][1]).not.toHaveProperty('notify');

    fill(el, '#cd-start', '20:00');
    await settle(fixture);
    expect(api.reach).toHaveBeenCalledWith(10, '2999-02-01');
    submit(el);
    await settle(fixture);
    expect(api.update).toHaveBeenLastCalledWith(10, {
      starts_at: '20:00',
      from: '2999-02-01',
      notify: true,
    });
    expect(ref.close).toHaveBeenCalledTimes(2);
  });

  it('takes back a change waiting for its day', async () => {
    const schedule_change = {
      from_date: '2999-02-01',
      weekday: 4,
      starts_at: '20:30',
      duration_minutes: 60,
      room: { id: 5, name: 'Small' },
    };
    const { fixture, el, api, ref } = await render(
      { danceClass: danceClass({ schedule_change }) },
      [{ notify: true }, { notify: true }],
    );
    api.cancelChange.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 422, error: { message: 'Room busy' } }),
    );
    clickButton(el, 'timetable.changeRemove');
    await settle(fixture);
    expect(textOf(el)).toContain('Room busy');
    clickButton(el, 'timetable.changeRemove');
    await settle(fixture);
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('loads what can be chosen again when that failed', async () => {
    const rooms = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue([room()]);
    const { el, fixture } = await render({ danceClass: danceClass() }, [], undefined, { rooms });
    expect(el.querySelector('form')).toBeNull();
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el.querySelector('#cd-level')!)).toContain('Beginners');
  });

  it('works without rooms', async () => {
    const { el } = await render({}, [], undefined, { rooms: [] });
    expect(el.querySelector<HTMLSelectElement>('#cd-room')!.value).toBe('');
  });

  it('closes on cancel', async () => {
    const { el, ref } = await render({});
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalled();
  });
});
