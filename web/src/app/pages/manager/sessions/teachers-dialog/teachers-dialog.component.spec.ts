import { TestBed } from '@angular/core/testing';
import { SessionDetail, TeacherChoice } from '../../../../core/school.model';
import { SessionDatesApiService } from '../../../../core/session-dates-api.service';
import { sessionDetail } from '../../../../../testing/fixtures';
import {
  clickButton,
  fill,
  findButton,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { UnsavedService } from '../../../../shared/unsaved/unsaved.service';
import { TeachersDialogComponent } from './teachers-dialog.component';

describe('TeachersDialogComponent', () => {
  const lucia: TeacherChoice = { id: 40, name: 'Lucía', busy: null, away: true };
  const marc: TeacherChoice = { id: 41, name: 'Marc', busy: 'Balboa Beginners', away: false };
  const taught = {
    class: { ...sessionDetail().class, teachers: [{ id: 40, name: 'Lucía' }] },
  };
  const away = { id: 3, user_id: 40, name: 'Lucía', note: null, handled: false, replaced: false };

  async function render(over: Partial<SessionDetail>, choices: unknown = [lucia, marc]) {
    const api = mockService(SessionDatesApiService, {
      teacherChoices:
        choices instanceof Error
          ? vi.fn().mockRejectedValue(choices)
          : vi.fn().mockResolvedValue(choices),
      changeTeachers: vi.fn().mockResolvedValue({ emails: null }),
    });
    const dialog = provideDialog(sessionDetail({ ...taught, ...over }));
    TestBed.configureTestingModule({
      imports: [TeachersDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(TeachersDialogComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = (id: number) => el.querySelector<HTMLButtonElement>(`#td-teacher-${id}`)!;
    const send = async () => {
      submit(el);
      await settle(fixture);
    };
    return { fixture, el, box, send, api: api.mock, ref: dialog.ref };
  }

  it('starts without whoever cannot come, and saves who takes over', async () => {
    const { fixture, el, box, send, api, ref } = await render({ teachers_away: [away] });
    expect(box(40).getAttribute('aria-checked')).toBe('false');
    expect(textOf(el)).toContain('session.teachers.away');
    expect(textOf(el)).toContain('session.teachers.busy');
    const save = findButton(el, 'session.teachers.pick') as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    box(41).click();
    await settle(fixture);
    expect(textOf(save)).toContain('session.moveSave');
    fill(el, '#td-note', 'The playlist is in the folder');
    await send();
    expect(api.changeTeachers).toHaveBeenCalledWith(100, {
      teacher_ids: [41],
      teacher_name: null,
      note: 'The playlist is in the folder',
      notify: true,
    });
    expect(ref.close).toHaveBeenCalledWith({ emails: null });
  });

  it('takes the name of someone without an account, and tells nobody if asked not to', async () => {
    const { fixture, el, box, send, api } = await render({
      own_teachers: { usual: 'Lucía', guest: 'Zoe' },
    });
    expect(el.querySelector<HTMLInputElement>('#td-name')!.value).toBe('Zoe');
    expect(box(40).getAttribute('aria-checked')).toBe('true');
    box(40).click();
    fill(el, '#td-name', ' Zoe Martin ');
    el.querySelector<HTMLButtonElement>('#td-notify')!.click();
    await settle(fixture);
    await send();
    expect(api.changeTeachers).toHaveBeenCalledWith(100, {
      teacher_ids: [],
      teacher_name: 'Zoe Martin',
      note: null,
      notify: false,
    });
  });

  it('only asks for a name in a school without teacher accounts', async () => {
    const { el, ref } = await render({ class: { ...taught.class, teachers: [] } }, []);
    expect(el.querySelector('fieldset')).toBeNull();
    expect(el.querySelector('#td-name')).not.toBeNull();
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith();
  });

  it('stays open and says what went wrong', async () => {
    const { el, send, api, ref } = await render({});
    api.changeTeachers.mockRejectedValue(new Error('x'));
    await send();
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('saves nothing until the list has loaded', async () => {
    const { el, api, fixture } = await render({}, new Error('x'));
    expect((findButton(el, 'session.moveSave') as HTMLButtonElement).disabled).toBe(true);
    api.teacherChoices.mockResolvedValue([marc]);
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('Marc');
  });

  it('asks before ticks are lost, not when they are as they were', async () => {
    const { fixture, box } = await render({});
    const loses = () => TestBed.inject(UnsavedService)['loses']();
    expect(loses()).toBe(false);
    box(41).click();
    await settle(fixture);
    expect(loses()).toBe(true);
    box(41).click();
    await settle(fixture);
    expect(loses()).toBe(false);
  });
});
