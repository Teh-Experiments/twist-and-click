import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { SessionService } from '../../../../core/session.service';
import { StaffApiService } from '../../../../core/staff-api.service';
import { TeacherList } from '../../../../core/school.model';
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
import { teacher } from '../../../../../testing/teacher.fixtures';
import { TwoFactorOffService } from '../../../../shared/two-factor-off/two-factor-off.service';
import { ErasePersonService } from '../../../../shared/erase-person/erase-person.service';
import { TeachersTabComponent } from './teachers-tab.component';

describe('TeachersTabComponent', () => {
  const lucia = teacher();
  const jorge = teacher({
    id: 41,
    name: 'Jorge',
    email: 'jorge@example.com',
    teacher_scope: 'all',
    invitation_pending: true,
    classes: [],
  });
  const old = teacher({ id: 42, name: 'Old', active: false });
  const list: TeacherList = {
    data: [lucia, jorge, old],
    old_names: [{ name: 'Marta y Pablo', classes: 2 }],
  };

  async function render(dialogs = mockDialogs(), teachers = vi.fn().mockResolvedValue(list)) {
    const api = mockService(StaffApiService, {
      teachers,
      createTeacher: { data: lucia, invitation_sent: true },
      updateTeacher: { data: lucia },
      inviteTeacher: UNUSED,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [TeachersTabComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(TeachersTabComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it('lists teachers with what they see and their classes, and the old names', async () => {
    const { el } = await render();
    const rows = el.querySelectorAll('[data-testid="teacher"]');
    expect(rows.length).toBe(3);
    expect(textOf(rows[0] as HTMLElement)).toContain('teachers.seesOwn');
    expect(textOf(rows[0] as HTMLElement)).toMatch(/19:00 · Lindy Hop · Beginners/);
    expect(textOf(rows[1] as HTMLElement)).toContain('teachers.seesAll');
    for (const row of [rows[0], rows[1]]) {
      const scope = row.querySelector('[data-testid="teacher-scope"]')!;
      expect(scope.getAttribute('tabindex')).toBe('0');
      expect(scope.getAttribute('icon')).toBe('iconoirEye');
    }
    expect(textOf(rows[1] as HTMLElement)).toContain('teachers.noClasses');
    expect(textOf(rows[1] as HTMLElement)).toContain('students.pending');
    expect(textOf(rows[2] as HTMLElement)).toContain('setup.accountInactive');
    const names = el.querySelector<HTMLElement>('[data-testid="old-names"]')!;
    expect(textOf(names)).toContain('Marta y Pablo');
    expect(textOf(names)).toContain('teachers.classCount.other');
  });

  it('says when there are none', async () => {
    const { el } = await render(
      mockDialogs(),
      vi.fn().mockResolvedValue({ data: [], old_names: [] }),
    );
    expect(textOf(el)).toContain('teachers.none');
    expect(el.querySelector('[data-testid="old-names"]')).toBeNull();
  });

  it('adds a teacher, from scratch or from an old name, and says when the email failed', async () => {
    const value = { name: 'Ane', email: 'ane@example.com', phone: null, teacher_scope: 'all' };
    const { fixture, el, api, notify } = await render(formDialogs(value, value, undefined));
    clickButton(el, 'teachers.add');
    await settle(fixture);
    expect(api.createTeacher).toHaveBeenCalledWith({ ...value, from_name: null });
    expect(notify.success).toHaveBeenCalledWith('managers.invited');

    api.createTeacher.mockResolvedValue({ data: lucia, invitation_sent: false });
    clickButton(el, 'teachers.makeAccount');
    await settle(fixture);
    expect(api.createTeacher).toHaveBeenLastCalledWith({ ...value, from_name: 'Marta y Pablo' });
    expect(notify.error).toHaveBeenCalledWith(null, 'teachers.inviteFailed');

    clickButton(el, 'teachers.add');
    await settle(fixture);
    expect(api.createTeacher).toHaveBeenCalledTimes(2);
  });

  it('edits a teacher', async () => {
    const changed = { ...lucia, teacher_scope: 'all' };
    const { fixture, el, api, notify } = await render(formDialogs(changed, undefined));
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(api.updateTeacher).toHaveBeenCalledWith(40, changed);
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(api.updateTeacher).toHaveBeenCalledTimes(1);
  });

  it('deactivates after asking, reactivates and resends an invitation', async () => {
    const { fixture, el, api, notify } = await render(mockDialogs(false, true));
    clickButton(el, 'managers.deactivate');
    await settle(fixture);
    expect(api.updateTeacher).not.toHaveBeenCalled();
    clickButton(el, 'managers.deactivate');
    await settle(fixture);
    expect(api.updateTeacher).toHaveBeenCalledWith(40, { active: false });
    clickButton(el, 'managers.reactivate');
    await settle(fixture);
    expect(api.updateTeacher).toHaveBeenCalledWith(42, { active: true });
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    expect(api.inviteTeacher).toHaveBeenCalledWith(41);
    expect(notify.sent).toHaveBeenCalledWith('managers.invited');
    api.inviteTeacher.mockRejectedValue(new Error('x'));
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('says who is deactivated, and the days they were going to teach for others', async () => {
    const dialogs = mockDialogs(false, false);
    const list = [
      teacher({ covers: ['2027-01-19', '2027-02-02'] }),
      teacher({ id: 41, name: 'Marc' }),
    ];
    const { fixture, el } = await render(
      dialogs,
      vi.fn().mockResolvedValue({ data: list, old_names: [] }),
    );
    const translate = vi.spyOn(TestBed.inject(TranslateService), 'instant');
    for (const row of el.querySelectorAll<HTMLElement>('[data-testid="teacher"]')) {
      clickButton(row, 'managers.deactivate');
      await settle(fixture);
    }
    const texts = dialogs.mock.open.mock.calls.map((c) => c[1].message);
    expect(texts).toEqual([
      'teachers.deactivateHelp teachers.deactivateCovers',
      'teachers.deactivateHelp',
    ]);
    expect(translate).toHaveBeenCalledWith('teachers.deactivateConfirm', { name: 'Marc' });
    expect(translate).toHaveBeenCalledWith('teachers.deactivateCovers', {
      days: '19 de enero y 2 de febrero',
    });
  });

  it('offers the invitation to a teacher whose first one could not be sent', async () => {
    const { fixture, el, api } = await render(
      mockDialogs(),
      vi.fn().mockResolvedValue({ data: [teacher({ never_invited: true })], old_names: [] }),
    );
    expect(textOf(el)).toContain('students.neverInvited');
    clickButton(el, 'students.sendInvitation');
    await settle(fixture);
    expect(api.inviteTeacher).toHaveBeenCalledWith(40);
  });

  it('offers to turn off two-step login only for active teachers who have it on', async () => {
    const data = [
      teacher({ two_factor: true }),
      teacher({ id: 41, two_factor: false }),
      teacher({ id: 42, two_factor: true, active: false }),
    ];
    const teachers = vi.fn().mockResolvedValue({ data, old_names: [] });
    const off = mockService(TwoFactorOffService, { turnOff: UNUSED });
    TestBed.overrideProvider(TwoFactorOffService, { useValue: off.mock });
    const { fixture, el } = await render(mockDialogs(true), teachers);
    const rows = [...el.querySelectorAll('[data-testid="teacher"]')];
    expect(rows.map((r) => !!r.querySelector('app-two-factor-off'))).toEqual([true, false, false]);
    clickButton(el, 'twoFactorOff.button');
    await settle(fixture);
    expect(off.mock.turnOff).toHaveBeenCalledWith(40);
    expect(teachers).toHaveBeenCalledTimes(2);
  });

  it('deletes the data of a deactivated teacher, never of an active one', async () => {
    const teachers = vi.fn().mockResolvedValue(list);
    const erase = mockService(ErasePersonService, { erase: UNUSED });
    TestBed.overrideProvider(ErasePersonService, { useValue: erase.mock });
    const { fixture, el } = await render(formDialogs({ current_password: 'secret' }), teachers);
    const rows = [...el.querySelectorAll('[data-testid="teacher"]')];
    expect(rows.map((r) => !!r.querySelector('app-erase-person'))).toEqual([false, false, true]);
    clickButton(el, 'erasePerson.button');
    await settle(fixture);
    expect(erase.mock.erase).toHaveBeenCalledWith(42, 'secret');
    expect(teachers).toHaveBeenCalledTimes(2);
  });

  it('reports a failed load', async () => {
    const { el } = await render(mockDialogs(), vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('common.loadFailed');
  });

  it('adds nobody in the public demo, and says so', async () => {
    const dialogs = mockDialogs();
    const { el, notify } = await render(dialogs);
    TestBed.inject(SessionService).demo.set(true);
    clickButton(el, 'teachers.add');
    expect(notify.info).toHaveBeenCalledWith('demo.noNewPeople');
    expect(dialogs.mock.open).not.toHaveBeenCalled();
  });
});
