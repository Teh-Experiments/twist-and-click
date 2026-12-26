import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../core/student-api.service';
import { studentSession } from '../../../../testing/fixtures';
import {
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  UNUSED,
} from '../../../../testing/providers';
import { SessionActionsService } from './session-actions.service';

describe('SessionActionsService', () => {
  function setup(...answers: unknown[]) {
    const api = mockService(StudentApiService, {
      reportAbsence: UNUSED,
      withdrawAbsence: {},
      releaseMySpot: {},
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    return {
      actions: TestBed.inject(SessionActionsService),
      api: api.mock,
      notify: notify.mock,
    };
  }

  it('sends nothing when the student says no', async () => {
    const { actions, api } = setup(false, false);
    expect(await actions.report(studentSession(), 'UTC')).toBe(false);
    expect(await actions.release(studentSession())).toBe(false);
    expect(api.reportAbsence).not.toHaveBeenCalled();
    expect(api.releaseMySpot).not.toHaveBeenCalled();
  });

  it('reports, withdraws and gives a spot back, saying so', async () => {
    const { actions, api, notify } = setup(true, true);
    expect(await actions.report(studentSession(), 'UTC')).toBe(true);
    expect(await actions.withdraw(studentSession())).toBe(true);
    expect(await actions.release(studentSession())).toBe(true);
    expect(api.releaseMySpot).toHaveBeenCalledWith(100);
    expect(notify.success.mock.calls.flat()).toEqual([
      'absences.reported',
      'absences.withdrawn',
      'spots.released',
    ]);
    expect(actions.busy()).toBe(false);
  });

  it('shows why it was refused, and still asks for a fresh page', async () => {
    const { actions, api, notify } = setup();
    api.withdrawAbsence.mockRejectedValue(new Error('late'));
    expect(await actions.withdraw(studentSession())).toBe(true);
    expect(notify.error).toHaveBeenCalled();
    expect(actions.busy()).toBe(false);
  });
});
