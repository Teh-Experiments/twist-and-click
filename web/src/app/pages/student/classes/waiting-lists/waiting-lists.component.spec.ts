import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../../core/student-api.service';
import {
  StandIns,
  UNUSED,
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { fullClass, myWaitlistEntry } from '../../../../../testing/waitlist.fixtures';
import { JoinWaitlistDialogComponent } from './join-waitlist-dialog/join-waitlist-dialog.component';
import { WaitingListsComponent } from './waiting-lists.component';

describe('WaitingListsComponent', () => {
  async function render(
    waitlists: StandIns<StudentApiService>['waitlists'],
    ...answers: unknown[]
  ) {
    const api = mockService(StudentApiService, { waitlists, leaveWaitlist: UNUSED });
    const notify = mockNotify();
    const dialogs = mockDialogs(...answers);
    TestBed.configureTestingModule({
      imports: [WaitingListsComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(WaitingListsComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, dialogs: dialogs.mock };
  }

  it('is not there while no class is full and they wait for none', async () => {
    const { el } = await render({ data: [], full: [] });
    expect(textOf(el).trim()).toBe('');
  });

  it('lists the classes they wait for, and leaves one after asking', async () => {
    const { fixture, el, api, notify } = await render(
      { data: [myWaitlistEntry(), myWaitlistEntry({ id: 4, role: null })], full: [] },
      false,
      true,
    );
    const rows = [...el.querySelectorAll('li')].map(textOf);
    expect(rows[0]).toContain('roles.follower');
    expect(rows[1]).not.toContain('roles.');
    expect(el.querySelector('[data-testid=join-waitlist]')).toBeNull();
    clickButton(el, 'waitlist.leave');
    await settle(fixture);
    expect(api.leaveWaitlist).not.toHaveBeenCalled();
    clickButton(el, 'waitlist.leave');
    await settle(fixture);
    expect(api.leaveWaitlist).toHaveBeenCalledWith(3);
    expect(notify.success).toHaveBeenCalledWith('waitlist.left');
    expect(api.waitlists).toHaveBeenCalledTimes(2);
  });

  it('offers the full classes to wait for', async () => {
    const full = [fullClass()];
    const { fixture, el, api, notify, dialogs } = await render({ data: [], full }, false, true);
    clickButton(el, 'waitlist.join');
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledWith(JoinWaitlistDialogComponent, { full });
    expect(api.waitlists).toHaveBeenCalledTimes(1);
    clickButton(el, 'waitlist.join');
    await settle(fixture);
    expect(notify.success).toHaveBeenCalledWith('waitlist.joined');
    expect(api.waitlists).toHaveBeenCalledTimes(2);
  });

  it('lets them try again when it could not be loaded', async () => {
    const waitlists = vi
      .fn()
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue({ data: [myWaitlistEntry()], full: [] });
    const { fixture, el } = await render(waitlists);
    el.querySelector<HTMLElement>('app-load-failed button')!.click();
    await settle(fixture);
    expect(el.querySelector('[data-testid=waiting-lists]')).not.toBeNull();
  });
});
