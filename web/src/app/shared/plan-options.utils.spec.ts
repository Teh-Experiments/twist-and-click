import { enrolment, term } from '../../testing/fixtures';
import { classPriceOptions, inBundle, planChoices } from './plan-options.utils';

describe('plan options', () => {
  const priced = term({
    prices: [
      { price_unit: 'month', price: 40 },
      { price_unit: 'quarter', price: 110 },
    ],
    class_prices: [
      { dance_class_id: 10, price_unit: 'month', price: 55 },
      { dance_class_id: 11, price_unit: 'quarter', price: 90 },
    ],
  });

  it('uses the price of the class where it has its own', () => {
    const prices = (id: number | null) => classPriceOptions(priced, id).map((o) => o.price);
    // In the usual order: quarter, then month.
    expect(prices(10)).toEqual([110, 55]);
    expect(prices(11)).toEqual([90, 40]);
    expect(prices(null)).toEqual([110, 40]);
    expect(classPriceOptions(undefined, 10)).toEqual([]);
  });

  it('writes the price after each way of paying', () => {
    expect(planChoices(classPriceOptions(priced, null), (n) => `${n} €`)).toEqual([
      { value: 'quarter', key: 'setup.term.units.quarter', detail: '110 €' },
      { value: 'month', key: 'setup.term.units.month', detail: '40 €' },
    ]);
  });

  it('gives each of a couple their half of the couple price, when there is one', () => {
    const couples = [
      { price_unit: 'month' as const, price: 40, couple_price: 70 },
      { price_unit: 'quarter' as const, price: 110, couple_price: null },
    ];
    const money = (n: number) => `${n} €`;
    const each = (withPartner?: boolean) =>
      planChoices(couples, money, withPartner).map((o) => o.detail);
    expect(each(true)).toEqual(['35 €', '110 €']);
    expect(each(false)).toEqual(['40 €', '110 €']);
    expect(each()).toEqual(['40 €', '110 €']);
  });

  it('counts a class towards a bundle unless it has its own price or is paid as a couple', () => {
    const bundled = term({
      price_unit: 'month',
      prices: [
        { price_unit: 'month', price: 40, couple_price: 70 },
        { price_unit: 'quarter', price: 110 },
      ],
      class_prices: [{ dance_class_id: 11, price_unit: 'month', price: 55 }],
      bundles: [
        { name: 'Two', classes: 2, price_unit: 'month', price: 60 },
        { name: 'Two', classes: 2, price_unit: 'quarter', price: 160 },
      ],
    });
    const partner = { couple_id: 1, user_id: 21, name: 'Iván' };
    const counts = (over: Parameters<typeof enrolment>[0], of = bundled) =>
      inBundle(enrolment({ dance_class_id: 10, price_unit: 'month', ...over }), of);
    expect(counts({})).toBe(true);
    expect(counts({ dance_class_id: 11 })).toBe(false);
    expect(counts({ dance_class_id: 11, price_unit: 'quarter' })).toBe(true);
    expect(counts({ partner })).toBe(false);
    expect(counts({ partner, price_unit: 'quarter' })).toBe(true);
    expect(counts({}, { ...bundled, bundles: [] })).toBe(false);
    expect(inBundle(enrolment(), undefined)).toBe(false);
  });
});
