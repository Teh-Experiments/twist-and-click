import { TestBed } from '@angular/core/testing';
import { EngagementApiService } from '../core/engagement-api.service';
import { formDialogs, mockNotify, mockService, provideTestApp } from '../../testing/providers';
import { RenewalRemindersService } from './renewal-reminders.service';

describe('RenewalRemindersService', () => {
  function setup(...answers: unknown[]) {
    const engagement = mockService(EngagementApiService, {
      remindToRenew: { sent: 2, skipped: 0 },
    });
    const notify = mockNotify();
    const dialogs = formDialogs(...answers);
    TestBed.configureTestingModule({
      providers: [provideTestApp(), engagement.provider, notify.provider, dialogs.provider],
    });
    return {
      reminders: TestBed.inject(RenewalRemindersService),
      engagement: engagement.mock,
      notify: notify.mock,
    };
  }
  const winter = { id: 8, name: 'Winter' };

  it('sends them a hundred at a time, with the note', async () => {
    const { reminders, engagement, notify } = setup({ note: ' Until Friday ' });
    const ids = Array.from({ length: 101 }, (_, i) => i + 1);
    expect(await reminders.send(winter, ids)).toBe(true);
    expect(engagement.remindToRenew.mock.calls).toEqual([
      [8, ids.slice(0, 100), 'Until Friday'],
      [8, [101], 'Until Friday'],
    ]);
    expect(notify.success).toHaveBeenCalledWith('students.remind.sent.other', { n: 4 });
  });

  it('sends nothing when the dialog is closed', async () => {
    const { reminders, engagement } = setup(undefined);
    expect(await reminders.send(winter, [1])).toBe(false);
    expect(engagement.remindToRenew).not.toHaveBeenCalled();
  });
});
