import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { HolidaysApiService } from '../../../../core/holidays-api.service';
import { Holiday, HolidayPreview } from '../../../../core/school.model';
import { FORM_REMOVE } from '../../../../shared/form-dialog/form-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { holiday } from '../../../../../testing/fixtures';
import {
  clickButton,
  fill,
  mockNotify,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { HolidayDialogComponent, openHoliday } from './holiday-dialog.component';

describe('HolidayDialogComponent', () => {
  const dates = (n: number): HolidayPreview['sessions'] =>
    Array.from({ length: n }, (_, i) => ({
      id: i,
      date: '2026-12-24',
      start: '19:00',
      name: `Class ${i}`,
    }));

  async function render(over: Partial<HolidayPreview> = {}, edited?: Holiday) {
    const preview = {
      sessions: dates(7),
      restored: [],
      students: 40,
      teachers: 3,
      mail_configured: true,
      visitors: [],
      ...over,
    };
    const saved = { ...holiday(), emails: 43 };
    const api = mockService(HolidaysApiService, { preview, create: saved, update: saved });
    const notify = mockNotify();
    const dialog = provideDialog({ holiday: edited });
    TestBed.configureTestingModule({
      imports: [HolidayDialogComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(HolidayDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, ref: dialog.ref };
  }

  type Page = Awaited<ReturnType<typeof render>>;
  const box = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-testid=preview]');

  async function write(page: Page, from = '2026-12-24', to = '2026-12-26') {
    fill(page.el, '#hd-name', 'Christmas');
    fill(page.el, '#hd-from', from);
    fill(page.el, '#hd-to', to);
    await settle(page.fixture);
  }

  it('shows what it cancels once both days are in, and emails the people when saved', async () => {
    const page = await render();
    const { el, api, notify, ref, fixture } = page;
    expect(box(el)).toBeNull();
    await write(page, '2026-12-26', '2026-12-24');
    // The wrong way round: nothing to ask about.
    expect(api.preview).not.toHaveBeenCalledWith('2026-12-26', '2026-12-24', undefined);
    await write(page);
    expect(api.preview).toHaveBeenLastCalledWith('2026-12-24', '2026-12-26', undefined);
    expect(textOf(box(el)!)).toContain('setup.holiday.cancels.other');
    expect(box(el)!.querySelectorAll('li').length).toBe(6);
    expect(textOf(box(el)!)).toContain('setup.holiday.more');
    submit(el);
    await settle(fixture);
    expect(api.create).toHaveBeenCalledWith({
      name: 'Christmas',
      starts_on: '2026-12-24',
      ends_on: '2026-12-26',
      notify: true,
    });
    expect(notify.success).toHaveBeenCalledWith('setup.holiday.savedTold.other', { n: 43 });
    expect(ref.close).toHaveBeenCalledWith(expect.objectContaining({ emails: 43 }));
  });

  it('emails nobody when unticked, or when the school has no email', async () => {
    const page = await render({ sessions: dates(1) });
    await write(page);
    expect(textOf(box(page.el)!)).toContain('setup.holiday.cancels.one');
    page.el.querySelector<HTMLElement>('#hd-notify')!.click();
    submit(page.el);
    await settle(page.fixture);
    expect(page.api.create).toHaveBeenCalledWith(expect.objectContaining({ notify: false }));
    expect(page.notify.success).toHaveBeenCalledExactlyOnceWith('common.saved');
    TestBed.resetTestingModule();
    const off = await render({ mail_configured: false });
    await write(off);
    expect(off.el.querySelector('#hd-notify')).toBeNull();
    expect(textOf(box(off.el)!)).toContain('timetable.notifyOff');
    submit(off.el);
    await settle(off.fixture);
    expect(off.api.create).toHaveBeenCalledWith(expect.objectContaining({ notify: false }));
  });

  it('names the visitors, whom the app can’t write to', async () => {
    const untold = (page: Page) => page.el.querySelector<HTMLElement>('[data-testid=untold]');
    const page = await render({ visitors: [{ name: 'Ana', date: '2026-12-24' }] });
    await write(page);
    expect(textOf(untold(page)!)).toContain('visitors.untoldDates');
    TestBed.resetTestingModule();
    const none = await render();
    await write(none);
    expect(untold(none)).toBeNull();
  });

  it('opens a holiday to change or delete, and says when it cancels nothing more', async () => {
    const { el, ref } = await render({ sessions: [] }, holiday());
    expect(el.querySelector<HTMLInputElement>('#hd-name')!.value).toBe('Christmas');
    expect(textOf(box(el)!)).toContain('setup.holiday.cancelsNoMore');
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith();
    clickButton(el, 'common.delete');
    expect(ref.close).toHaveBeenLastCalledWith(FORM_REMOVE);
  });

  it('says which classes are back on when a saved one gets shorter, and emails them', async () => {
    const page = await render({ sessions: [], restored: dates(1) }, holiday());
    expect(page.api.preview).toHaveBeenCalledWith('2026-12-24', '2026-12-26', holiday().id);
    expect(textOf(box(page.el)!)).toContain('setup.holiday.restores.one');
    expect(textOf(box(page.el)!)).toContain('setup.holiday.notifyChanges');
    submit(page.el);
    await settle(page.fixture);
    expect(page.api.update).toHaveBeenCalledWith(
      holiday().id,
      expect.objectContaining({ notify: true }),
    );
  });

  it('can be saved without the preview, and shows what the server refused', async () => {
    const page = await render();
    page.api.preview.mockRejectedValue(new Error('x'));
    await write(page);
    expect(box(page.el)).toBeNull();
    expect(textOf(page.el)).toContain('common.loadFailed');
    expect(textOf(page.el)).toContain('setup.holiday.savedUnseen');
    page.api.create.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { message: 'Overlaps another.' } }),
    );
    submit(page.el);
    await settle(page.fixture);
    expect(textOf(page.el)).toContain('Overlaps another');
  });

  it('waits for what it would cancel before it can be saved', async () => {
    const page = await render();
    const save = () => page.el.querySelector<HTMLButtonElement>('button[type=submit]')!;
    let answer!: (p: unknown) => void;
    page.api.preview.mockReturnValue(new Promise((done) => (answer = done)));
    expect(save().disabled).toBe(false);
    await write(page);
    expect(save().disabled).toBe(true);
    answer({
      sessions: dates(1),
      restored: [],
      students: 1,
      teachers: 1,
      mail_configured: true,
      visitors: [],
    });
    await settle(page.fixture);
    expect(save().disabled).toBe(false);
    submit(page.el);
    await settle(page.fixture);
    expect(page.api.create).toHaveBeenCalledWith(expect.objectContaining({ notify: true }));
  });

  it('shows why the days are refused', async () => {
    const page = await render();
    page.api.preview.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { message: 'Longer than a year.' } }),
    );
    await write(page);
    expect(textOf(page.el)).toContain('Longer than a year.');
    expect(textOf(page.el)).not.toContain('common.loadFailed');
  });

  it('opens in a dialog', async () => {
    const open = vi.fn().mockResolvedValue(undefined);
    await openHoliday({ open } as unknown as DialogService, holiday());
    expect(open).toHaveBeenCalledWith(HolidayDialogComponent, { holiday: holiday() });
  });

  it('starts the last day as the first, and leaves alone one that was picked', async () => {
    const { el, fixture } = await render();
    const last = () => el.querySelector<HTMLInputElement>('#hd-to')!.value;
    const first = async (day: string) => {
      fill(el, '#hd-from', day);
      await settle(fixture);
    };
    // Typing the year: 0002, 0020, 0202...
    await first('0202-12-08');
    expect(last()).toBe('');
    await first('2026-12-08');
    expect(last()).toBe('2026-12-08');
    await first('2026-12-07');
    expect(last()).toBe('2026-12-07');
    fill(el, '#hd-to', '2026-12-09');
    await first('2026-12-06');
    expect(last()).toBe('2026-12-09');
    await first('2026-12-24');
    expect(last()).toBe('2026-12-24');
  });

  it('says that classes already held stay, for days gone by', async () => {
    const held = (page: Page) => page.el.querySelector('[data-testid=already-held]');
    const page = await render({ sessions: [] });
    await write(page, '2020-01-07', '2020-01-07');
    expect(held(page)).not.toBeNull();
    // There were classes on that day: not "there are none".
    expect(textOf(box(page.el)!)).not.toContain('setup.holiday.cancelsNone');
    await write(page, '2020-01-07', '2999-01-08');
    expect(held(page)).not.toBeNull();
    expect(textOf(box(page.el)!)).toContain('setup.holiday.cancelsNoMore');
    expect(textOf(box(page.el)!)).not.toContain('setup.holiday.cancelsNone');
    await write(page, '2999-01-07', '2999-01-08');
    expect(held(page)).toBeNull();
  });
});
