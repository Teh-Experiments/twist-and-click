import { HttpErrorResponse } from '@angular/common/http';
import { byUnit, byUnitErrors, isSet } from './term-prices.utils';

describe('term prices utils', () => {
  it('lists the price each, or for a couple, by way of paying', () => {
    const list = [
      { price_unit: 'month' as const, price: 40, couple_price: 72 },
      { price_unit: 'term' as const, price: 110 },
    ];
    expect(byUnit(list)).toEqual({ term: 110, quarter: null, month: 40, week: null, class: null });
    expect(byUnit(list, 'couple_price')).toEqual({
      term: null,
      quarter: null,
      month: 72,
      week: null,
      class: null,
    });
    expect([isSet(0), isSet(null), isSet(undefined)]).toEqual([true, false, false]);
  });

  it('puts the server’s errors under the form’s fields', () => {
    const err = new HttpErrorResponse({
      status: 422,
      error: {
        errors: {
          'options.0.price': ['a'],
          'options.1.couple_price': ['b'],
          'classes.2.prices.1.couple_price': ['c'],
          'classes.2.prices.0.price': ['d'],
          'bundles.0.name': ['e'],
          visit_price: ['f'],
          'classes.2.visit_price': ['g'],
        },
      },
    });
    const out = byUnitErrors(err, ['term', 'month']) as HttpErrorResponse;
    expect(out.error.errors).toEqual({
      'options.term': ['a'],
      'couples.month': ['b'],
      'classes.2.couples.month': ['c'],
      'classes.2.prices.term': ['d'],
      'bundles.0.name': ['e'],
      visit: ['f'],
      'classes.2.visit': ['g'],
    });
    const other = new Error('x');
    expect(byUnitErrors(other, [])).toBe(other);
  });
});
