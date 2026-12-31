import { TestBed } from '@angular/core/testing';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { HolidaysApiService } from '../../../../core/holidays-api.service';
import { HolidayPreview } from '../../../../core/school.model';
import { SetupApiService } from '../../../../core/setup-api.service';
import { holiday, term } from '../../../../../testing/fixtures';
import { REMOVED } from '../../../../shared/dialog-action.utils';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  StandIns,
  textOf,
} from '../../../../../testing/providers';
import { HolidayDialogComponent } from '../holiday-dialog/holiday-dialog.component';
import { HolidaysTabComponent } from './holidays-tab.component';

const terms = [
  term(),
  term({ id: 9, name: 'Spring', starts_on: '2026-04-01', ends_on: '2026-06-30' }),
];
const holidays = [
  holiday({ sessions_count: 3 }),
  holiday({ id: 12, name: 'Easter', starts_on: '2026-04-02', ends_on: '2026-04-02' }),
];
const back: HolidayPreview = {
  sessions: [],
  restored: [{ id: 1, date: '2026-12-24', start: '19:00', name: 'Lindy hop' }],
  students: 9,
  teachers: 1,
  mail_configured: true,
  visitors: [],
};

describe('HolidaysTabComponent', () => {
  async function render(
    dialogs = mockDialogs(),
    removal: StandIns<HolidaysApiService>['removal'] = back,
    emails: number | null = null,
  ) {
    const api = mockService(HolidaysApiService, { list: holidays, removal, remove: { emails } });
    const setupApi = mockService(SetupApiService, { terms });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [HolidaysTabComponent],
      providers: [
        provideTestApp(),
        api.provider,
        setupApi.provider,
        dialogs.provider,
        notify.provider,
      ],
    });
    // The school's clock, pinned to a fixed day (UTC midday, so any time zone agrees).
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-19T12:00:00Z'));
    const fixture = TestBed.createComponent(HolidaysTabComponent);
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      page: fixture.componentInstance,
      api: api.mock,
      dialogs: dialogs.mock,
      notify: notify.mock,
    };
  }

  it('shows holidays with their length, term and classes off, past ones folded', async () => {
    const { el } = await render();
    const first = el.querySelector<HTMLElement>('ul > li')!;
    expect(textOf(first)).toContain('Christmas');
    expect(textOf(first)).toContain('setup.holiday.days.other');
    expect(textOf(first)).toContain('Autumn');
    expect(first.querySelector('[data-testid=holiday-off]')?.textContent).toContain(
      'setup.holiday.classesOff.other',
    );
    const folded = el.querySelector<HTMLElement>('[data-testid=folded]')!;
    expect(textOf(folded)).toContain('Easter');
    expect(textOf(folded)).toContain('setup.holiday.days.one');
    expect(textOf(folded)).toContain('Spring');
  });

  it('opens a new holiday, or the one of a card, and loads them again once saved', async () => {
    const { el, page, fixture, api, dialogs } = await render(
      mockDialogs(undefined, holiday(), undefined, holiday()),
    );
    await page.add();
    expect(dialogs.open).toHaveBeenLastCalledWith(HolidayDialogComponent, { holiday: undefined });
    expect(api.list).toHaveBeenCalledTimes(1);
    await page.add();
    expect(api.list).toHaveBeenCalledTimes(2);
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(dialogs.open).toHaveBeenLastCalledWith(HolidayDialogComponent, {
      holiday: holidays[0],
      remove: expect.any(Function),
    });
    expect(api.list).toHaveBeenCalledTimes(2);
    await page.edit(holidays[0]);
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  describe('deleting one', () => {
    /** Presses Delete in the holiday's dialog, then answers the question with `value` (none: says no). */
    async function remove(
      removal: StandIns<HolidaysApiService>['removal'],
      emails: number | null,
      value?: object,
    ) {
      const dialogs = mockDialogs();
      const t = await render(dialogs, removal, emails);
      dialogs.mock.open
        .mockImplementationOnce(async (_, data) => ((await data.remove()) ? REMOVED : undefined))
        .mockImplementationOnce(async (_, data) => (value ? data.save(value) : undefined));
      await t.page.edit(holidays[0]);
      const question = dialogs.mock.open.mock.calls.at(-1)![1];
      return { ...t, question, fields: question.fields.map((f: { key: string }) => f.key) };
    }

    it('offers to email the people whose classes are back on', async () => {
      const { fields, api, notify } = await remove(back, 10, { notify: true });
      expect(fields).toEqual(['notify']);
      expect(api.remove).toHaveBeenCalledWith(holiday().id, true);
      expect(notify.success).toHaveBeenCalledWith('setup.holiday.deletedTold.other', { n: 10 });
      expect(api.list).toHaveBeenCalledTimes(2);
    });

    it('names the visitors to tell in person, also when the school has no email', async () => {
      const visitors = [{ name: 'Ana', date: '2026-12-24' }];
      const some = await remove({ ...back, visitors, mail_configured: false }, null, {});
      expect(some.question.intro).toBe('visitors.untoldDates');
      TestBed.resetTestingModule();
      expect((await remove(back, 10, {})).question.intro).toBeUndefined();
    });

    it.each([
      ['no class comes back', { ...back, restored: [] }],
      ['what comes back is not known', vi.fn().mockRejectedValue(new Error('x'))],
    ])('only asks when %s', async (_, removal) => {
      const { fields, api, notify } = await remove(removal, null, {});
      expect(fields).toEqual([]);
      expect(api.remove).toHaveBeenCalledWith(holiday().id, false);
      expect(notify.success).toHaveBeenCalledWith('common.deleted');
    });

    it('keeps it when the manager says no', async () => {
      const { api } = await remove(back, null);
      expect(api.remove).not.toHaveBeenCalled();
      expect(api.list).toHaveBeenCalledTimes(1);
    });
  });
});
