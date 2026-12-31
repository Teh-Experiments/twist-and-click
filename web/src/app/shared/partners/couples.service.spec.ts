import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { classSummary, enrolment } from '../../../testing/fixtures';
import {
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  UNUSED,
  StandIns,
} from '../../../testing/providers';
import { CouplesApiService } from '../../core/couples-api.service';
import { EnrolmentsApiService } from '../../core/enrolments-api.service';
import { CouplesService } from './couples.service';
import { PartnerDialogComponent } from './partner-dialog/partner-dialog.component';

describe('CouplesService', () => {
  const mine = enrolment({ partner: { couple_id: 5, user_id: 21, name: 'Iván' } });
  const clash = new HttpErrorResponse({ status: 422, error: { errors: { role: ['Same role'] } } });

  function setUp(
    dialogs = mockDialogs(),
    changeRole: StandIns<EnrolmentsApiService>['changeRole'] = UNUSED,
  ) {
    const api = mockService(EnrolmentsApiService, {
      changeRole,
      unenrol: { data: enrolment(), ended: true },
    });
    const couples = mockService(CouplesApiService, { swapRoles: UNUSED });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      providers: [
        provideTestApp(),
        api.provider,
        couples.provider,
        dialogs.provider,
        notify.provider,
      ],
    });
    return {
      service: TestBed.inject(CouplesService),
      api: api.mock,
      couples: couples.mock,
      dialogs: dialogs.mock,
      notify: notify.mock,
    };
  }

  it('opens the partner of a student in a class', async () => {
    const { service, dialogs } = setUp(mockDialogs(true));
    expect(await service.edit(mine, classSummary(), 'Eva')).toBe(true);
    expect(dialogs.open).toHaveBeenCalledWith(PartnerDialogComponent, {
      enrolment: mine,
      danceClass: classSummary(),
      name: 'Eva',
    });
    expect(await service.edit(mine, classSummary(), 'Eva')).toBe(false);
  });

  it('changes a role, and offers to swap when the partner has it', async () => {
    const { service, couples } = setUp(
      mockDialogs(true, false),
      vi.fn().mockResolvedValueOnce({}).mockRejectedValue(clash),
    );
    expect(await service.changeRole(mine, 'both')).toBe(true);
    expect(couples.swapRoles).not.toHaveBeenCalled();
    expect(await service.changeRole(mine, 'follower')).toBe(true);
    expect(couples.swapRoles).toHaveBeenCalledWith(5);
    expect(await service.changeRole(mine, 'follower')).toBe(false);
    expect(couples.swapRoles).toHaveBeenCalledTimes(1);
  });

  it('leaves other failures to the page', async () => {
    const { service } = setUp(mockDialogs(), vi.fn().mockRejectedValue(clash));
    await expect(service.changeRole(enrolment(), 'both')).rejects.toBe(clash);
    const down = new Error('down');
    vi.spyOn(TestBed.inject(EnrolmentsApiService), 'changeRole').mockRejectedValue(down);
    await expect(service.changeRole(mine, 'both')).rejects.toBe(down);
  });

  it('takes out one of a couple, or both, and says when past classes keep them', async () => {
    const { service, api, notify } = setUp(formDialogs({ both: true }, { both: false }));
    expect(await service.remove(mine, 'Eva')).toBe(true);
    expect(api.unenrol).toHaveBeenCalledWith(40, { withPartner: true });
    expect(notify.success).toHaveBeenLastCalledWith('enrolments.endedToast');
    api.unenrol.mockResolvedValue(null);
    expect(await service.remove(mine, 'Eva')).toBe(true);
    expect(api.unenrol).toHaveBeenCalledWith(40, { withPartner: false });
    expect(notify.success).toHaveBeenLastCalledWith('common.deleted');
    expect(await service.remove(mine, 'Eva')).toBe(false);
  });

  it('asks before taking out a student without a partner, or deleting a past enrolment', async () => {
    const { service, api, dialogs } = setUp(mockDialogs(false, true, true));
    expect(await service.remove(enrolment(), 'Eva')).toBe(false);
    expect(api.unenrol).not.toHaveBeenCalled();
    expect(await service.remove(enrolment(), 'Eva')).toBe(true);
    expect(api.unenrol).toHaveBeenCalledWith(40, { confirm: false });
    // One that is over is deleted, partner or not.
    await service.remove({ ...mine, ends_on: '2020-01-01' }, 'Eva');
    expect(api.unenrol).toHaveBeenLastCalledWith(40, { confirm: true });
    // So is one of a term that is over.
    const term = { id: 1, name: 'Old', starts_on: '2020-01-01', ends_on: '2020-03-31' };
    expect(await service.remove({ ...mine, term }, 'Eva')).toBe(false);
    const titles = dialogs.open.mock.calls.map(([, data]) => (data as { title: string }).title);
    expect(titles).toEqual([
      'enrolments.removeConfirm',
      'enrolments.removeConfirm',
      'enrolments.deleteEndedConfirm',
      'enrolments.deleteEndedConfirm',
    ]);
  });

  it('asks again when the student had already left, and deletes only then', async () => {
    const left = new HttpErrorResponse({
      status: 409,
      error: { confirm_required: true, message: 'Already left' },
    });
    const { service, api, dialogs } = setUp(mockDialogs(true, false, true, true));
    api.unenrol.mockRejectedValueOnce(left);
    expect(await service.remove(enrolment(), 'Eva')).toBe(false);
    expect(dialogs.open).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ message: 'Already left' }),
      'sm',
    );
    api.unenrol.mockRejectedValueOnce(left).mockResolvedValueOnce(null);
    expect(await service.remove(enrolment(), 'Eva')).toBe(true);
    expect(api.unenrol).toHaveBeenLastCalledWith(40, { confirm: true });
  });
});
