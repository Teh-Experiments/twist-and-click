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
});
