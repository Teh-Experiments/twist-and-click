import { term } from '../../testing/fixtures';
import { classPriceOptions, planChoices } from './plan-options.utils';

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
});
