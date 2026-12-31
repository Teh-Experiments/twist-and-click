import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../../../core/session.service';
import { StaffApiService } from '../../../../core/staff-api.service';
import { Manager } from '../../../../core/school.model';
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
  later,
  findButton,
} from '../../../../../testing/providers';
import { ErasePersonService } from '../../../../shared/erase-person/erase-person.service';
import { ManagersTabComponent } from './managers-tab.component';

describe('ManagersTabComponent', () => {
  const me: Manager = {
    id: 1,
    name: 'Marta',
    email: 'marta@example.com',
    active: true,
    invitation_pending: false,
    never_invited: false,
    is_me: true,
  };
  const jon: Manager = {
    ...me,
    id: 2,
    name: 'Jon',
    email: 'jon@example.com',
    invitation_pending: true,
    is_me: false,
  };
  const old: Manager = {
    ...me,
    id: 3,
    name: 'Old',
    email: 'old@example.com',
    active: false,
    is_me: false,
  };

  async function render(
    dialogs = mockDialogs(),
    managers = vi.fn().mockResolvedValue({ data: [me, jon, old] }),
  ) {
    const api = mockService(StaffApiService, {
      managers,
      createManager: { data: jon, invitation_sent: true },
      updateManager: UNUSED,
      inviteManager: UNUSED,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ManagersTabComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(ManagersTabComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it('lists the managers; nobody can deactivate themselves', async () => {
    const { el } = await render();
    const text = textOf(el);
    expect(text).toContain('Marta');
    expect(text).toContain('managers.you');
    expect(text).toContain('students.pending');
    expect(text).toContain('setup.accountInactive');
    expect(el.querySelectorAll('li')[0].querySelector('button')).toBeNull();
  });

  it('invites a manager and says when the email failed', async () => {
    const { fixture, el, api, notify } = await render(
      formDialogs(
        { name: 'Jon', email: 'jon@example.com', current_password: 'mine' },
        { name: 'Ane', email: 'ane@example.com', current_password: 'mine' },
        undefined,
      ),
    );
    clickButton(el, 'managers.add');
    await settle(fixture);
    expect(api.createManager).toHaveBeenCalledWith({
      name: 'Jon',
      email: 'jon@example.com',
      current_password: 'mine',
    });
    expect(notify.success).toHaveBeenCalledWith('managers.invited');
    api.createManager.mockResolvedValue({ data: jon, invitation_sent: false });
    clickButton(el, 'managers.add');
    await settle(fixture);
    expect(notify.failed).toHaveBeenCalledWith('managers.inviteFailed');
    clickButton(el, 'managers.add');
    await settle(fixture);
    expect(api.createManager).toHaveBeenCalledTimes(2);
  });

  it('deactivates after asking, reactivates and resends an invitation', async () => {
    const { fixture, el, api, notify } = await render(mockDialogs(false, true));
    clickButton(el, 'managers.deactivate');
    await settle(fixture);
    expect(api.updateManager).not.toHaveBeenCalled();
    clickButton(el, 'managers.deactivate');
    await settle(fixture);
    expect(api.updateManager).toHaveBeenCalledWith(2, { active: false });
    clickButton(el, 'managers.reactivate');
    await settle(fixture);
    expect(api.updateManager).toHaveBeenCalledWith(3, { active: true });
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    expect(api.inviteManager).toHaveBeenCalledWith(2);
    expect(notify.sent).toHaveBeenCalledWith('managers.invited');
    api.inviteManager.mockRejectedValue(new Error('x'));
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('waits while an invitation goes out', async () => {
    const { fixture, el, api } = await render();
    const sending = later<never>();
    api.inviteManager.mockReturnValueOnce(sending.promise);
    clickButton(el, 'students.resendInvite');
    fixture.detectChanges();
    const waits = (text: string) => (findButton(el, text) as HTMLButtonElement).disabled;
    expect([waits('students.resendInvite'), waits('managers.deactivate')]).toEqual([true, true]);
    sending.resolve({} as never);
    await settle(fixture);
    expect(waits('managers.deactivate')).toBe(false);
  });

  it('deletes the data of a deactivated manager, never of an active one', async () => {
    const managers = vi.fn().mockResolvedValue({ data: [me, jon, old] });
    const erase = mockService(ErasePersonService, { erase: UNUSED });
    TestBed.overrideProvider(ErasePersonService, { useValue: erase.mock });
    const { fixture, el } = await render(formDialogs({ current_password: 'secret' }), managers);
    const rows = [...el.querySelectorAll('li')];
    expect(rows.map((r) => !!r.querySelector('app-erase-person'))).toEqual([false, false, true]);
    clickButton(el, 'erasePerson.button');
    await settle(fixture);
    expect(erase.mock.erase).toHaveBeenCalledWith(3, 'secret');
    // They are gone from the list the server gives next.
    expect(managers).toHaveBeenCalledTimes(2);
  });

  it('offers the invitation to a manager whose first one could not be sent', async () => {
    const stranded = { ...jon, invitation_pending: false, never_invited: true };
    const { fixture, el, api } = await render(
      mockDialogs(),
      vi.fn().mockResolvedValue({ data: [me, stranded] }),
    );
    expect(textOf(el)).toContain('students.neverInvited');
    clickButton(el, 'students.sendInvitation');
    await settle(fixture);
    expect(api.inviteManager).toHaveBeenCalledWith(2);
  });

  it('reports a failed load', async () => {
    const { el } = await render(mockDialogs(), vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('common.loadFailed');
  });

  it('adds nobody in the public demo, and says so', async () => {
    const dialogs = mockDialogs();
    const { el, notify } = await render(dialogs);
    TestBed.inject(SessionService).demo.set(true);
    clickButton(el, 'managers.add');
    expect(notify.info).toHaveBeenCalledWith('demo.noNewPeople');
    expect(dialogs.mock.open).not.toHaveBeenCalled();
  });
});
