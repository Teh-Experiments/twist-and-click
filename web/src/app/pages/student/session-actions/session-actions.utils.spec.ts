import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../core/student-api.service';
import { absence, availableSpot, studentSession } from '../../../../testing/fixtures';
import {
  later,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  UNUSED,
} from '../../../../testing/providers';
import { sessionActions } from './session-actions.utils';

describe('sessionActions', () => {
  function setup(answers: unknown[] = [], late = false) {
    const api = mockService(StudentApiService, {
      reportAbsence: { data: absence({ late }) },
      withdrawAbsence: UNUSED,
      takeSpot: UNUSED,
      releaseMySpot: UNUSED,
    });
    const notify = mockNotify();
    const reload = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    const actions = TestBed.runInInjectionContext(() => sessionActions(reload));
    return { actions, api: api.mock, notify: notify.mock, reload };
  }

  it('sends nothing when the student says no', async () => {
    const { actions, api, reload } = setup([false, false, false, undefined]);
    await actions.report(studentSession(), 'UTC');
    await actions.take(availableSpot());
    await actions.release(studentSession());
    await actions.goAway();
    expect(api.reportAbsence).not.toHaveBeenCalled();
    expect(api.takeSpot).not.toHaveBeenCalled();
    expect(api.releaseMySpot).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('does each, says so and loads the page again', async () => {
    const { actions, api, notify, reload } = setup([true, true, true, true]);
    await actions.report(studentSession(), 'UTC');
    await actions.withdraw(studentSession());
    await actions.take(availableSpot());
    await actions.release(studentSession());
    expect(api.releaseMySpot).toHaveBeenCalledWith(100);
    expect(notify.success.mock.calls.flat()).toEqual([
      'absences.reported',
      'absences.withdrawn',
      'spots.taken',
      'spots.released',
    ]);
    await actions.goAway();
    expect(reload).toHaveBeenCalledTimes(5);
  });

  it('says when a notice turned out to be late', async () => {
    const { actions, notify } = setup([true], true);
    await actions.report(studentSession(), 'UTC');
    expect(notify.success).toHaveBeenCalledWith('absences.reportedLate');
  });

  it('shows why it was refused, and still loads the page again', async () => {
    const { actions, api, notify, reload } = setup();
    api.withdrawAbsence.mockRejectedValue(new Error('late'));
    await actions.withdraw(studentSession());
    expect(notify.error).toHaveBeenCalled();
    expect(reload).toHaveBeenCalled();
  });

  it('keeps the buttons waiting until the page is up to date', async () => {
    const { actions, reload } = setup();
    const page = later<void>();
    reload.mockReturnValue(page.promise);
    const sent = actions.withdraw(studentSession());
    await vi.waitFor(() => expect(reload).toHaveBeenCalled());
    expect(actions.busy()).toBe(true);
    page.resolve();
    await sent;
    expect(actions.busy()).toBe(false);
  });
});
