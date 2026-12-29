import { enrolment, term } from '../../testing/fixtures';
import { bundledClasses, classPriceOptions, inBundle, planChoices } from './plan-options.utils';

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

  it('finds the classes a bundle is charged for, as Income does', () => {
    const winter = term({
      starts_on: '2027-01-01',
      ends_on: '2027-03-31',
      price_unit: 'month',
      prices: [
        { price_unit: 'month', price: 40 },
        { price_unit: 'quarter', price: 110 },
      ],
      bundles: [
        { name: 'Two', classes: 2, price_unit: 'month', price: 60 },
        { name: 'Two', classes: 2, price_unit: 'quarter', price: 160 },
        { name: 'Four', classes: 4, price_unit: 'month', price: 99 },
      ],
    });
    type Over = Parameters<typeof enrolment>[0];
    const found = (list: Over[], of = winter) => [
      ...bundledClasses(
        list.map((over, i) => enrolment({ id: i + 1, dance_class_id: i + 1, ...over })),
        () => of,
        '2027-02-01',
      ),
    ];
    // Together however each is paid.
    expect(found([{ price_unit: 'month' }, { price_unit: 'quarter' }])).toEqual([1, 2]);
    expect(found([{}])).toEqual([]);
    // One ends before the other begins: never two at once.
    expect(found([{ ends_on: '2027-02-10' }, { starts_on: '2027-02-11' }])).toEqual([]);
    expect(found([{ ends_on: '2027-02-10' }, { starts_on: '2027-02-10' }])).toEqual([1, 2]);
    expect(found([{ ends_on: '2027-01-20' }, {}])).toEqual([]);
    // In the way of paying of the first they joined, also after a change of role in it.
    const onlyMonth = { ...winter, bundles: winter.bundles!.slice(0, 1) };
    const roleChanged: Over[] = [
      { price_unit: 'month', ends_on: '2027-02-05' },
      { price_unit: 'month', dance_class_id: 1, starts_on: '2027-02-06' },
    ];
    const later: Over = { price_unit: 'quarter', starts_on: '2027-01-10' };
    const quarterToo = {
      ...winter,
      bundles: [...onlyMonth.bundles, { ...winter.bundles![1], classes: 3 }],
    };
    expect(found([...roleChanged, later], quarterToo).sort()).toEqual([1, 2, 3]);
    expect(found([{ price_unit: 'quarter' }, { price_unit: 'month' }], quarterToo)).toEqual([]);
    // One class alone, with a bundle of one.
    const single = { ...winter, bundles: [{ ...winter.bundles![0], classes: 1 }] };
    expect(found([{}], single)).toEqual([1]);
    expect(bundledClasses([enrolment()], () => undefined, '2027-02-01').size).toBe(0);
  });
});
