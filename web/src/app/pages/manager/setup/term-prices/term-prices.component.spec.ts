import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SetupApiService } from '../../../../core/setup-api.service';
import { term, termPrices } from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  fill,
  mockDialogs,
  mockNotify,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
  StandIns,
} from '../../../../../testing/providers';
import { DialogService } from '../../../../shared/dialog.service';
import { UnsavedService } from '../../../../shared/unsaved/unsaved.service';
import { TermPricesComponent, openTermPrices } from './term-prices.component';

describe('TermPricesComponent', () => {
  async function render(
    prices = termPrices(),
    save: StandIns<SetupApiService>['saveTermPrices'] = termPrices(),
    dialogs = mockDialogs(),
    load: StandIns<SetupApiService>['termPrices'] = prices,
  ) {
    const api = mockService(SetupApiService, { termPrices: load, saveTermPrices: save });
    const notify = mockNotify();
    const dialog = provideDialog({ term: prices.term });
    TestBed.configureTestingModule({
      imports: [TermPricesComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        dialogs.provider,
        ...dialog.providers,
      ],
    });
    const fixture = TestBed.createComponent(TermPricesComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      ref: dialog.ref,
    };
  }

  it('shows a price per option, the default, and each class’s own prices', async () => {
    const { el } = await render();
    const value = (sel: string) => el.querySelector<HTMLInputElement>(sel)!.value;
    expect(value('#tp-price-month')).toBe('35');
    expect(value('#tp-price-quarter')).toBe('90');
    expect(value('#tp-price-term')).toBe('');
    expect(textOf(el.querySelector('#tp-default')!)).toContain('setup.term.units.quarter');
    expect(textOf(el)).toContain('Lindy Hop Beginners');
    expect(textOf(el)).toContain('19:00 · Big room');
    // Two classes × the two options offered.
    const inputs = el.querySelectorAll<HTMLInputElement>(
      '[data-testid=class-prices] input:not([id^=tp-class-couple]):not([id^=tp-class-visit])',
    );
    expect(inputs).toHaveLength(4);
    expect(value('#tp-class-10-quarter')).toBe('120');
    expect(value('#tp-class-9-month')).toBe('');
    expect(el.querySelector<HTMLInputElement>('#tp-class-9-month')!.placeholder).toContain('35');
  });

  it('saves the options offered, the default and the class prices, and closes with them', async () => {
    const { el, fixture, api, ref } = await render();
    fill(el, '#tp-price-month', '');
    fill(el, '#tp-price-week', '8');
    fixture.detectChanges();
    choose(el, '#tp-default', 'setup.term.units.week');
    fixture.detectChanges();
    fill(el, '#tp-class-9-week', '10');
    submit(el);
    await settle(fixture);
    expect(api.saveTermPrices).toHaveBeenCalledWith(7, {
      options: [
        { price_unit: 'quarter', price: 90, couple_price: null },
        { price_unit: 'week', price: 8, couple_price: null },
      ],
      price_unit: 'week',
      visit_price: null,
      classes: [
        {
          dance_class_id: 10,
          visit_price: null,
          prices: [
            { price_unit: 'quarter', price: 120, couple_price: null },
            { price_unit: 'week', price: null, couple_price: null },
          ],
        },
        {
          dance_class_id: 9,
          visit_price: null,
          prices: [
            { price_unit: 'quarter', price: null, couple_price: null },
            { price_unit: 'week', price: 10, couple_price: null },
          ],
        },
      ],
      bundles: [],
    });
    expect(ref.close).toHaveBeenCalledWith(termPrices());
  });

  it('asks before students are moved from a price that goes, and stays open after a no', async () => {
    const conflict = new HttpErrorResponse({
      status: 409,
      error: { message: '3 students pay that way', confirm_required: true, impact: {} },
    });
    const save = vi.fn().mockRejectedValue(conflict);
    const dialogs = mockDialogs(false, true);
    const { el, fixture, ref } = await render(termPrices(), save, dialogs);
    fill(el, '#tp-price-month', '');
    submit(el);
    await settle(fixture);
    expect(dialogs.mock.open.mock.calls[0][1]).toMatchObject({
      title: 'setup.term.pricesMovedTitle',
      message: '3 students pay that way',
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(ref.close).not.toHaveBeenCalled();

    save.mockRejectedValueOnce(conflict).mockResolvedValueOnce(termPrices());
    submit(el);
    await settle(fixture);
    expect(save).toHaveBeenLastCalledWith(7, expect.objectContaining({ confirm: true }));
    expect(ref.close).toHaveBeenCalledWith(termPrices());
  });

  it('saves what a couple pays, for the term and for a class with its own price', async () => {
    const { el, fixture, api } = await render(
      termPrices({ options: [{ price_unit: 'month', price: 35, couple_price: 60 }] }),
    );
    expect(el.querySelector<HTMLInputElement>('#tp-couple-month')!.value).toBe('60');
    fill(el, '#tp-couple-month', '64');
    // Without its own price the class uses the term's, so there is nothing to type.
    expect(el.querySelector('#tp-class-couple-9-month')).toBeNull();
    fill(el, '#tp-class-9-month', '50');
    fixture.detectChanges();
    fill(el, '#tp-class-couple-9-month', '90');
    submit(el);
    await settle(fixture);
    expect(api.saveTermPrices).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        options: [{ price_unit: 'month', price: 35, couple_price: 64 }],
        classes: [
          expect.anything(),
          {
            dance_class_id: 9,
            visit_price: null,
            prices: [{ price_unit: 'month', price: 50, couple_price: 90 }],
          },
        ],
      }),
    );
  });

  it('saves what a single class costs, also when it is the only price', async () => {
    const { el, fixture, api } = await render(termPrices({ options: [] }));
    fill(el, '#tp-visit', '12,5');
    fixture.detectChanges();
    // One box per class, with the term's price as its hint.
    expect(el.querySelectorAll('[data-testid=class-prices] input')).toHaveLength(2);
    expect(el.querySelector<HTMLInputElement>('#tp-class-visit-9')!.placeholder).toContain('12');
    fill(el, '#tp-class-visit-10', '15');
    submit(el);
    await settle(fixture);
    expect(api.saveTermPrices).toHaveBeenCalledWith(7, {
      options: [],
      price_unit: null,
      visit_price: 12.5,
      classes: [
        { dance_class_id: 10, visit_price: 15, prices: [] },
        { dance_class_id: 9, visit_price: null, prices: [] },
      ],
      bundles: [],
    });
  });

  it('hints that a single class costs the price per class, when that is offered', async () => {
    const { el, fixture } = await render();
    const hint = () => el.querySelector<HTMLInputElement>('#tp-class-visit-9')!.placeholder;
    expect(hint()).toBe('');
    fill(el, '#tp-price-class', '9');
    fixture.detectChanges();
    expect(hint()).toContain('9');
    fill(el, '#tp-class-9-class', '11');
    fixture.detectChanges();
    expect(hint()).toContain('11');
  });

  it('shows the bundles, adds and removes them, and saves them per option', async () => {
    const { el, fixture, api } = await render(
      termPrices({
        bundles: [
          {
            name: 'Regular',
            classes: 2,
            prices: [
              { price_unit: 'month', price: 60 },
              { price_unit: 'quarter', price: 160 },
            ],
          },
        ],
      }),
    );
    const value = (sel: string) => el.querySelector<HTMLInputElement>(sel)!.value;
    expect(value('#tp-bundle-name-0')).toBe('Regular');
    expect(value('#tp-bundle-classes-0')).toBe('2');
    expect(value('#tp-bundle-0-quarter')).toBe('160');
    // A new one is for one class more than the biggest.
    el.querySelector<HTMLButtonElement>('[data-testid=add-bundle]')!.click();
    fixture.detectChanges();
    expect(value('#tp-bundle-classes-1')).toBe('3');
    expect(TestBed.inject(UnsavedService)['loses']()).toBe(true);
    fill(el, '#tp-bundle-name-1', ' Pass ');
    fill(el, '#tp-bundle-1-month', '80');
    el.querySelector<HTMLButtonElement>('[data-testid=add-bundle]')!.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('[data-testid=bundle]')).toHaveLength(3);
    el.querySelectorAll<HTMLButtonElement>(
      '[data-testid=bundle] button[aria-label^="setup.term.removeBundle: "]',
    )[2].click();
    fixture.detectChanges();
    submit(el);
    await settle(fixture);
    expect(api.saveTermPrices).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        bundles: [
          {
            name: 'Regular',
            classes: 2,
            prices: [
              { price_unit: 'quarter', price: 160 },
              { price_unit: 'month', price: 60 },
            ],
          },
          {
            name: 'Pass',
            classes: 3,
            prices: [
              { price_unit: 'quarter', price: null },
              { price_unit: 'month', price: 80 },
            ],
          },
        ],
      }),
    );
  });

  it('has no price per class for a bundle, and none at all when that is the only option', async () => {
    const { el, fixture, api } = await render(
      termPrices({
        bundles: [{ name: 'Regular', classes: 2, prices: [{ price_unit: 'month', price: 60 }] }],
      }),
    );
    fill(el, '#tp-price-class', '9');
    fixture.detectChanges();
    expect(el.querySelector('#tp-class-9-class')).not.toBeNull();
    expect(el.querySelector('#tp-bundle-0-class')).toBeNull();
    submit(el);
    await settle(fixture);
    const sent = () => api.saveTermPrices.mock.lastCall![1];
    expect(sent().bundles[0].prices).toEqual([
      { price_unit: 'quarter', price: null },
      { price_unit: 'month', price: 60 },
    ]);

    fill(el, '#tp-price-month', '');
    fill(el, '#tp-price-quarter', '');
    fixture.detectChanges();
    expect(el.querySelector('[data-testid=bundles]')).toBeNull();
    submit(el);
    await settle(fixture);
    expect(sent().bundles).toEqual([]);
  });

  it('needs a name for each bundle', async () => {
    const { el, fixture, api } = await render();
    el.querySelector<HTMLButtonElement>('[data-testid=add-bundle]')!.click();
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#tp-bundle-classes-0')!.value).toBe('2');
    submit(el);
    await settle(fixture);
    expect(api.saveTermPrices).not.toHaveBeenCalled();
  });

  it('defaults to the first option when the default one is taken away', async () => {
    const { el, fixture, api } = await render();
    fill(el, '#tp-price-quarter', '');
    fixture.detectChanges();
    // A single option: nothing to pick.
    expect(el.querySelector('#tp-default')).toBeNull();
    submit(el);
    await settle(fixture);
    expect(api.saveTermPrices).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        options: [{ price_unit: 'month', price: 35, couple_price: null }],
        price_unit: 'month',
      }),
    );
  });

  it('shows the server’s answer under the field of that option', async () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        errors: {
          'options.1.price': ['Too much.'],
          'classes.1.prices.0.price': ['Must be at least 0.'],
          'bundles.0.prices.1.price': ['Bundle too dear.'],
        },
      },
    });
    const { el, fixture, ref } = await render(
      termPrices({
        bundles: [{ name: 'Duo', classes: 2, prices: [{ price_unit: 'month', price: 60 }] }],
      }),
      vi.fn().mockRejectedValue(error),
    );
    submit(el);
    await settle(fixture);
    expect(textOf(el)).toContain('Too much.');
    expect(textOf(el)).toContain('Bundle too dear.');
    expect(textOf(el)).toContain('Must be at least 0.');
    expect(el.querySelector('p.bg-destructive-soft')).toBeNull();
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('says anything else in one message', async () => {
    const { el, fixture } = await render(
      termPrices(),
      vi.fn().mockRejectedValue(new Error('down')),
    );
    submit(el);
    await settle(fixture);
    expect(el.querySelector('p.bg-destructive-soft')).not.toBeNull();
  });

  it('always shows what a class costs on its own, so that it can be taken away', async () => {
    const prices = termPrices({ options: [] });
    prices.classes[0].visit_price = 15;
    const { el, fixture, api } = await render(prices);
    const own = el.querySelector<HTMLInputElement>('#tp-class-visit-10')!;
    expect(own.value).toBe('15');
    fill(el, '#tp-class-visit-10', '');
    submit(el);
    await settle(fixture);
    expect(api.saveTermPrices.mock.calls[0][1].classes[0].visit_price).toBeNull();
  });

  it('says when the term has no classes', async () => {
    const empty = await render(termPrices({ classes: [] }));
    expect(textOf(empty.el)).toContain('setup.term.noClasses');
  });

  it('opens as a dialog, and loads the prices again when that failed', async () => {
    const open = vi.fn().mockResolvedValue(termPrices());
    expect(await openTermPrices({ open } as unknown as DialogService, term())).toEqual(
      termPrices(),
    );
    expect(open).toHaveBeenCalledWith(TermPricesComponent, { term: term() }, 'lg');

    const loading = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(termPrices());
    const { el, fixture } = await render(termPrices(), undefined, undefined, loading);
    expect(el.querySelector('form')).toBeNull();
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(el.querySelector<HTMLInputElement>('#tp-price-month')!.value).toBe('35');
  });

  it('takes a comma for the cents in every price', async () => {
    const { el, fixture, api } = await render();
    const boxes = el.querySelectorAll<HTMLInputElement>('input[id^=tp-price], input[id^=tp-class]');
    expect(boxes.length).toBeGreaterThan(4);
    // A number box would drop the comma, depending on the browser's language.
    for (const box of boxes) expect(box.type, box.id).toBe('text');
    fill(el, '#tp-price-month', '35,50');
    fill(el, '#tp-class-9-month', '41,25');
    submit(el);
    await settle(fixture);
    const sent = api.saveTermPrices.mock.lastCall![1];
    expect(sent.options).toContainEqual({ price_unit: 'month', price: 35.5, couple_price: null });
    const own = sent.classes.find((c: { dance_class_id: number }) => c.dance_class_id === 9);
    expect(own.prices).toContainEqual({ price_unit: 'month', price: 41.25, couple_price: null });
  });

  it('saves with a bundle left unfinished once the term has no price it goes with', async () => {
    const { el, fixture, api } = await render();
    el.querySelector<HTMLButtonElement>('[data-testid=add-bundle]')!.click();
    fixture.detectChanges();
    fill(el, '#tp-price-month', '');
    fill(el, '#tp-price-quarter', '');
    fill(el, '#tp-price-class', '12');
    await settle(fixture);
    expect(el.querySelector('[data-testid=bundles]')).toBeNull();
    submit(el);
    await settle(fixture);
    expect(api.saveTermPrices.mock.lastCall![1].bundles).toEqual([]);
  });
});
