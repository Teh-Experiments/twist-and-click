import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SetupApiService } from '../../../core/setup-api.service';
import { RecordListConfig } from '../../../shared/record-list/record-list.component';
import {
  classSummary,
  discipline,
  holiday,
  room,
  term,
  termPrices,
} from '../../../../testing/fixtures';
import { DialogService } from '../../../shared/dialog.service';
import {
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../testing/providers';
import { SchoolClockService } from '../../../core/school-clock.service';
import { HolidaysApiService } from '../../../core/holidays-api.service';
import { HolidayDialogComponent } from './holiday-dialog/holiday-dialog.component';
import { HolidayRemovalService } from './holiday-dialog/holiday-removal.service';
import { SetupComponent } from './setup.component';
import { TermDialogComponent } from './term-dialog/term-dialog.component';

type Configs = {
  rooms: RecordListConfig<{ id: number }>;
  terms: RecordListConfig<{ id: number }>;
  holidays: RecordListConfig<{ id: number }>;
  select(tab: string): void;
  count(key: string, n: number): string;
  hours(m: number): string;
};

const TODAY = '2026-12-19';
const terms = [
  term({
    sessions_count: 16,
    holiday_sessions_count: 3,
    students_count: 42,
    prices: [
      { price_unit: 'quarter', price: 120 },
      { price_unit: 'month', price: 45 },
    ],
    class_prices_count: 2,
    bundles: [
      { name: 'Duo', classes: 2, price_unit: 'quarter', price: 200 },
      { name: 'Duo', classes: 2, price_unit: 'month', price: 80 },
      { name: 'Trio', classes: 3, price_unit: 'month', price: 110 },
    ],
  }),
  term({ id: 9, name: 'Spring', starts_on: '2026-04-01', ends_on: '2026-06-30' }),
  term({ id: 11, name: 'Winter', starts_on: '2027-01-11', ends_on: '2027-03-31' }),
];
const holidays = [
  holiday({ sessions_count: 3 }),
  holiday({ id: 12, name: 'Easter', starts_on: '2026-04-02', ends_on: '2026-04-02' }),
];
const usage = [
  {
    ...room(),
    classes_count: 3,
    weekly_minutes: 270,
    busiest: { class: classSummary(), enrolled: 15 },
  },
  {
    ...room({ id: 5, name: 'Small room', capacity: null }),
    classes_count: 1,
    weekly_minutes: 60,
    busiest: { class: classSummary(), enrolled: 6 },
  },
  {
    ...room({ id: 6, name: 'Old room', active: false }),
    classes_count: 0,
    weekly_minutes: 0,
    busiest: null,
  },
];

describe('SetupComponent', () => {
  async function render(tab?: string, listed = terms) {
    const api = mockService(SetupApiService, {
      disciplineUsage: [discipline()],
      rooms: [room(), room({ id: 5, capacity: null, active: false })],
      roomUsage: usage,
      terms: listed,
      createRoom: UNUSED,
      updateRoom: UNUSED,
      deleteRoom: {},
      createTerm: UNUSED,
      updateTerm: UNUSED,
      deleteTerm: {},
      termPrices: termPrices(),
    });
    const holidaysApi = mockService(HolidaysApiService, {
      list: holidays,
      create: UNUSED,
      update: UNUSED,
      remove: UNUSED,
    });
    const dialogs = mockDialogs();
    TestBed.configureTestingModule({
      imports: [SetupComponent],
      providers: [
        provideTestApp(),
        api.provider,
        holidaysApi.provider,
        dialogs.provider,
        mockNotify().provider,
      ],
    });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    // The school's clock, pinned to a fixed day (UTC midday, so any time zone agrees).
    TestBed.inject(SchoolClockService).now.set(Date.parse(TODAY + 'T12:00:00Z'));
    const fixture = TestBed.createComponent(SetupComponent);
    if (tab) fixture.componentRef.setInput('tab', tab);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      page: fixture.componentInstance as unknown as Configs,
      api: api.mock,
      holidaysApi: holidaysApi.mock,
      dialogs: dialogs.mock,
      navigate,
    };
  }

  it('opens on disciplines, or on the tab in the address', async () => {
    expect(textOf((await render()).el)).toContain('Lindy Hop');
    TestBed.resetTestingModule();
    const { el } = await render('rooms');
    expect(textOf(el)).toContain('Big room');
  });

  it('keeps the chosen tab in the address', async () => {
    const { page, navigate } = await render('terms');
    page.select('terms');
    expect(navigate).not.toHaveBeenCalled();
    page.select('holidays');
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { tab: 'holidays' },
      replaceUrl: true,
    });
  });

  it('falls back to disciplines for an unknown tab', async () => {
    const { el } = await render('nope');
    expect(textOf(el)).toContain('Lindy Hop');
  });

  it('lists rooms and saves them', async () => {
    const { page, api } = await render();
    const c = page.rooms;
    expect(c.name(room() as never)).toBe('Big room');
    await c.load();
    await c.create({});
    await c.update(4, {});
    await c.remove!(4);
    expect(api.roomUsage).toHaveBeenCalled();
    expect(api.createRoom).toHaveBeenCalledWith({});
    expect(api.updateRoom).toHaveBeenCalledWith(4, {});
    expect(api.deleteRoom).toHaveBeenCalledWith(4);
  });

  it('lists terms and saves them', async () => {
    const { page, api } = await render();
    const c = page.terms;
    expect(c.name(term() as never)).toBe('Autumn');
    await c.load();
    await c.create({});
    await c.update(7, {});
    await c.remove!(7);
    expect(api.terms).toHaveBeenCalled();
    expect(api.createTerm).toHaveBeenCalled();
    expect(api.updateTerm).toHaveBeenCalledWith(7, {});
    expect(api.deleteTerm).toHaveBeenCalledWith(7, false);
  });

  it('opens the form of a term, a new one as long as the latest', async () => {
    const { page, api, dialogs } = await render();
    const save = vi.fn();
    await page.terms.form!(undefined, save);
    expect(dialogs.open).toHaveBeenLastCalledWith(TermDialogComponent, {
      term: undefined,
      value: { period: 'quarterly' },
      save,
    });
    api.terms.mockResolvedValueOnce([
      term({ period: 'monthly' }),
      term({ id: 2, starts_on: '2020-01-01' }),
    ]);
    await page.terms.load();
    await page.terms.form!(term(), save);
    expect(dialogs.open).toHaveBeenLastCalledWith(TermDialogComponent, {
      term: term(),
      value: { period: 'monthly' },
      save,
    });
  });

  it('shows each term’s price and opens its class prices, reloading after a save', async () => {
    const { el, api, fixture } = await render('terms');
    const cards = [...el.querySelectorAll<HTMLElement>('[data-testid=term-price]')];
    // In the usual order: the quarter before the month.
    expect(textOf(cards[0])).toMatch(/setup\.term\.per\.quarter.*·.*setup\.term\.per\.month/);
    expect(textOf(cards[0])).toContain('setup.term.ownPrices.other');
    // Two bundles, whatever the options they are priced in.
    expect(textOf(cards[0].querySelector('[data-testid=term-bundles]')!)).toContain(
      'setup.term.bundleCount.other',
    );
    expect(textOf(cards[1])).toContain('setup.term.noPrice');
    expect(cards[1].querySelector('[data-testid=term-bundles]')).toBeNull();
    const open = vi
      .spyOn(TestBed.inject(DialogService), 'open')
      .mockResolvedValueOnce(termPrices())
      .mockResolvedValueOnce(undefined);
    const calls = api.terms.mock.calls.length;
    cards[0].querySelector<HTMLButtonElement>('[data-testid=term-prices]')!.click();
    await settle(fixture);
    expect(api.termPrices).toHaveBeenCalledWith(7);
    expect(open).toHaveBeenCalledWith(expect.anything(), { prices: termPrices() }, 'lg');
    expect(api.terms.mock.calls.length).toBe(calls + 1);
    // Cancelled: nothing reloads.
    cards[0].querySelector<HTMLButtonElement>('[data-testid=term-prices]')!.click();
    await settle(fixture);
    expect(api.terms.mock.calls.length).toBe(calls + 1);
    // A failed load is said.
    api.termPrices.mockRejectedValueOnce(new Error('down'));
    cards[0].querySelector<HTMLButtonElement>('[data-testid=term-prices]')!.click();
    await settle(fixture);
  });

  it('opens the prices once for a double click', async () => {
    const { el, fixture } = await render('terms');
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockResolvedValue(undefined);
    const button = el.querySelector<HTMLButtonElement>('[data-testid=term-prices]')!;
    button.click();
    button.click();
    await settle(fixture);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('has a button to edit a term beside its prices', async () => {
    const { el, fixture } = await render('terms');
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockResolvedValue(undefined);
    const edit = el.querySelector<HTMLButtonElement>('[data-testid=term-edit]')!;
    // Not called the same as the card, which is a button too.
    expect(edit.getAttribute('aria-label')).toMatch(/^common\.edit \(./);
    edit.click();
    await settle(fixture);
    expect(open).toHaveBeenCalledWith(TermDialogComponent, expect.anything());
  });

  it('shows what a single class costs in a term, also when it is the only price', async () => {
    const { el } = await render('terms', [
      term({ visit_price: 12 }),
      term({ id: 2, prices: [], visit_price: 0 }),
    ]);
    const cards = [...el.querySelectorAll<HTMLElement>('[data-testid=term-price]')];
    expect(cards.map((c) => !!c.querySelector('[data-testid=term-visit]'))).toEqual([true, true]);
    expect(textOf(cards[0])).toContain('setup.term.perVisit');
    expect(textOf(cards[1])).not.toContain('setup.term.noPrice');
  });

  it('does not say that a term has no price when only some classes have theirs', async () => {
    const { el } = await render('terms', [term({ prices: [], class_prices_count: 1 })]);
    const card = el.querySelector<HTMLElement>('[data-testid=term-price]')!;
    expect(textOf(card)).not.toContain('setup.term.noPrice');
    const own = textOf(card.querySelector('[data-testid=term-own-prices]')!);
    expect(own.trim()).toMatch(/^setup\.term\.ownPrices\.one/);
  });

  it('lists holidays and saves them', async () => {
    const { page, holidaysApi: api, dialogs } = await render();
    const c = page.holidays;
    expect(c.name(holiday() as never)).toBe('Christmas');
    await c.load();
    await c.create({});
    await c.update(8, {});
    expect(api.create).toHaveBeenCalled();
    expect(api.update).toHaveBeenCalledWith(8, {});
    const removal = vi
      .spyOn(TestBed.inject(HolidayRemovalService), 'remove')
      .mockResolvedValue(true);
    expect(await c.removeForm!(holiday())).toBe(true);
    expect(removal).toHaveBeenCalledWith(holiday());
    const save = vi.fn();
    await c.form!(undefined, save);
    expect(dialogs.open).toHaveBeenCalledWith(HolidayDialogComponent, { holiday: undefined, save });
  });

  it('shows each room as a card with how it is used', async () => {
    const { el } = await render('rooms');
    const cards = [...el.querySelectorAll<HTMLElement>('ul > li')];
    expect(cards.map((c) => c.querySelector('p')?.textContent?.trim())).toEqual([
      'Big room',
      'Small room',
      'Old room',
    ]);
    expect(textOf(cards[0])).toContain('setup.room.places');
    expect(textOf(cards[0])).toContain('setup.room.classes.other');
    expect(textOf(cards[0])).toContain('setup.room.hours');
    expect(textOf(cards[0])).toContain('setup.room.busiest');
    expect(cards[0].querySelector('[data-testid=room-fill]')).not.toBe(null);
    expect(cards[0].querySelector('a')?.getAttribute('href')).toBe('/manager/calendar?room=4');
    // No capacity: the busiest class shows how many are enrolled instead.
    expect(textOf(cards[1])).toContain('setup.room.noCapacity');
    expect(textOf(cards[1])).toContain('setup.room.classes.one');
    expect(textOf(cards[1])).toContain('setup.room.enrolled');
    expect(cards[1].querySelector('[data-testid=room-fill]')).toBe(null);
    expect(textOf(cards[2])).toContain('setup.inactive');
    expect(textOf(cards[2])).not.toContain('setup.room.busiest');
    expect(textOf(cards[2])).not.toContain('setup.room.hours');
  });

  it('shows the running term first with its progress, the gap before the next, and folds past ones', async () => {
    const { el } = await render('terms');
    const shown = [...el.querySelectorAll<HTMLElement>('ul > li')].filter(
      (li) => !li.closest('details'),
    );
    expect(shown.map((c) => c.querySelector('p')?.textContent?.trim())).toEqual([
      'Autumn',
      'Winter',
    ]);
    expect(textOf(shown[0])).toContain('setup.term.status.current');
    expect(shown[0].querySelector('[data-testid=term-progress]')).not.toBe(null);
    expect(textOf(shown[0])).toContain('setup.term.progress.other');
    expect(textOf(shown[0])).toContain('42');
    expect(textOf(shown[1])).toContain('setup.term.status.upcoming');
    expect(textOf(shown[1])).toContain('setup.term.startsIn.other');
    expect(shown[1].querySelector('[data-testid=term-progress]')).toBe(null);
    expect(el.querySelectorAll('[data-testid=term-gap]')).toHaveLength(1);
    const folded = el.querySelector<HTMLElement>('[data-testid=folded]')!;
    expect(textOf(folded)).toContain('Spring');
    expect(textOf(folded)).toContain('setup.term.status.past');
  });

  it('shows holidays with their length, term and classes off, past ones folded', async () => {
    const { el } = await render('holidays');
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

  it('picks the singular for one', async () => {
    const { page } = await render();
    expect(page.count('setup.holiday.days', 1)).toBe('setup.holiday.days.one');
    expect(page.count('setup.holiday.days', 0)).toBe('setup.holiday.days.other');
  });
});
