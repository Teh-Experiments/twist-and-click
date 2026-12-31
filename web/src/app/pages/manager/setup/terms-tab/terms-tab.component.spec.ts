import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { term, termPrices } from '../../../../../testing/fixtures';
import { REMOVED } from '../../../../shared/dialog-action.utils';
import {
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { TermDialogComponent } from '../term-dialog/term-dialog.component';
import { TermPricesComponent } from '../term-prices/term-prices.component';
import { TermsTabComponent } from './terms-tab.component';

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

describe('TermsTabComponent', () => {
  async function render(listed = terms, dialogs = mockDialogs()) {
    const api = mockService(SetupApiService, { terms: listed, deleteTerm: {} });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [TermsTabComponent],
      providers: [provideTestApp(), api.provider, dialogs.provider, notify.provider],
    });
    // The school's clock, pinned to a fixed day (UTC midday, so any time zone agrees).
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-19T12:00:00Z'));
    const fixture = TestBed.createComponent(TermsTabComponent);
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

  it('shows the running term first with its progress, the gap before the next, and folds past ones', async () => {
    const { el } = await render();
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

  it('shows what a single class costs in a term, also when it is the only price', async () => {
    const { el } = await render([
      term({ visit_price: 12 }),
      term({ id: 2, prices: [], visit_price: 0 }),
    ]);
    const cards = [...el.querySelectorAll<HTMLElement>('[data-testid=term-price]')];
    expect(cards.map((c) => !!c.querySelector('[data-testid=term-visit]'))).toEqual([true, true]);
    expect(textOf(cards[0])).toContain('setup.term.perVisit');
    expect(textOf(cards[1])).not.toContain('setup.term.noPrice');
  });

  it('does not say that a term has no price when only some classes have theirs', async () => {
    const { el } = await render([term({ prices: [], class_prices_count: 1 })]);
    const card = el.querySelector<HTMLElement>('[data-testid=term-price]')!;
    expect(textOf(card)).not.toContain('setup.term.noPrice');
    const own = textOf(card.querySelector('[data-testid=term-own-prices]')!);
    expect(own.trim()).toMatch(/^setup\.term\.ownPrices\.one/);
  });

  it('shows each term’s prices, bundles and classes with their own', async () => {
    const { el } = await render();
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
  });

  it('opens a term’s prices, and loads the terms again once saved', async () => {
    const { el, fixture, api, dialogs } = await render(
      undefined,
      mockDialogs(undefined, termPrices()),
    );
    const press = async () => {
      el.querySelector<HTMLButtonElement>('[data-testid=term-prices]')!.click();
      await settle(fixture);
    };
    await press();
    expect(dialogs.open).toHaveBeenCalledWith(TermPricesComponent, { term: terms[0] }, 'lg');
    expect(api.terms).toHaveBeenCalledTimes(1);
    await press();
    expect(api.terms).toHaveBeenCalledTimes(2);
  });

  it('has a button to edit a term beside its prices', async () => {
    const { el, fixture, api, dialogs } = await render(undefined, mockDialogs(term()));
    const edit = el.querySelector<HTMLButtonElement>('[data-testid=term-edit]')!;
    // Not called the same as the card, which is a button too.
    expect(edit.getAttribute('aria-label')).toMatch(/^common\.edit \(./);
    edit.click();
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledWith(TermDialogComponent, {
      term: terms[0],
      remove: expect.any(Function),
    });
    expect(api.terms).toHaveBeenCalledTimes(2);
  });

  it('starts a new term as long as the latest one', async () => {
    const listed = [term({ id: 2, starts_on: '2020-01-01' }), term({ period: 'monthly' })];
    const { page, api, dialogs } = await render(listed, mockDialogs(undefined, term()));
    await page.add();
    expect(dialogs.open).toHaveBeenLastCalledWith(TermDialogComponent, {
      value: { period: 'monthly' },
    });
    expect(api.terms).toHaveBeenCalledTimes(1);
    api.terms.mockResolvedValue([]);
    await page.add();
    expect(api.terms).toHaveBeenCalledTimes(2);
    // The very first one.
    await page.add();
    expect(dialogs.open).toHaveBeenLastCalledWith(TermDialogComponent, { value: undefined });
  });

  it('deletes a term after asking, twice when students would lose something', async () => {
    const answers = [REMOVED, false, REMOVED, true, false, REMOVED, true, true];
    const { page, api, notify } = await render(undefined, mockDialogs(...answers));
    await page.edit(terms[0]);
    expect(api.deleteTerm).not.toHaveBeenCalled();
    const conflict = new HttpErrorResponse({
      status: 409,
      error: { message: 'Takes 3 students out', confirm_required: true },
    });
    api.deleteTerm.mockRejectedValueOnce(conflict).mockRejectedValueOnce(conflict);
    await page.edit(terms[0]);
    expect(api.deleteTerm).toHaveBeenCalledExactlyOnceWith(7, false);
    expect(notify.success).not.toHaveBeenCalled();
    await page.edit(terms[0]);
    expect(api.deleteTerm).toHaveBeenLastCalledWith(7, true);
    expect(notify.success).toHaveBeenCalledWith('common.deleted');
  });
});
