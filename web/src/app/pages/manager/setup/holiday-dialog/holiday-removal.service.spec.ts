import { TestBed } from '@angular/core/testing';
import { HolidaysApiService } from '../../../../core/holidays-api.service';
import { HolidayPreview } from '../../../../core/school.model';
import { holiday } from '../../../../../testing/fixtures';
import {
  formDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  StandIns,
} from '../../../../../testing/providers';
import { HolidayRemovalService } from './holiday-removal.service';

describe('HolidayRemovalService', () => {
  const back: HolidayPreview = {
    sessions: [],
    restored: [{ id: 1, date: '2026-12-24', start: '19:00', name: 'Lindy hop' }],
    students: 9,
    teachers: 1,
    mail_configured: true,
    visitors: [],
  };

  function setup(
    removal: StandIns<HolidaysApiService>['removal'],
    emails: number | null,
    value?: object,
  ) {
    const api = mockService(HolidaysApiService, {
      removal,
      remove: vi.fn().mockResolvedValue({ emails }),
    });
    const notify = mockNotify();
    const dialogs = formDialogs(value);
    TestBed.configureTestingModule({
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fields = () =>
      dialogs.mock.open.mock.calls[0][1].fields.map((f: { key: string }) => f.key);
    const remove = () => TestBed.inject(HolidayRemovalService).remove(holiday());
    const intro = () => dialogs.mock.open.mock.calls[0][1].intro;
    return { remove, fields, intro, api: api.mock, notify: notify.mock };
  }

  it('offers to email the people whose classes are back on', async () => {
    const t = setup(back, 10, { notify: true });
    expect(await t.remove()).toBe(true);
    expect(t.fields()).toEqual(['notify']);
    expect(t.api.remove).toHaveBeenCalledWith(holiday().id, true);
    expect(t.notify.success).toHaveBeenCalledWith('setup.holiday.deletedTold.other', { n: 10 });
  });

  it('names the visitors to tell in person, also when the school has no email', async () => {
    const visitors = [{ name: 'Ana', date: '2026-12-24' }];
    const t = setup({ ...back, visitors, mail_configured: false }, null, {});
    await t.remove();
    expect(t.intro()).toBe('visitors.untoldDates');
    TestBed.resetTestingModule();
    const none = setup(back, 10, {});
    await none.remove();
    expect(none.intro()).toBeUndefined();
  });

  it.each([
    ['no class comes back', { ...back, restored: [] }],
    ['the school has no email', { ...back, mail_configured: false }],
    ['what comes back is not known', vi.fn().mockRejectedValue(new Error('x'))],
  ])('only asks when %s', async (_, removal) => {
    const t = setup(removal, null, {});
    expect(await t.remove()).toBe(true);
    expect(t.fields()).toEqual([]);
    expect(t.api.remove).toHaveBeenCalledWith(holiday().id, false);
    expect(t.notify.success).toHaveBeenCalledWith('common.deleted');
  });

  it('keeps it when the manager says no', async () => {
    const t = setup(back, null);
    expect(await t.remove()).toBe(false);
    expect(t.api.remove).not.toHaveBeenCalled();
  });
});
