import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../testing/providers';
import { school as schoolData } from '../../testing/fixtures';
import { SessionService } from '../core/session.service';
import {
  amountText,
  readAmount,
  formatMoney,
  moneyTicks,
  priceUnitOf,
  schoolMoney,
} from './money.utils';

describe('money utils', () => {
  it('shows whole amounts without cents and others with two decimals', () => {
    expect(formatMoney(120, 'EUR', 'en')).toBe('€120');
    expect(formatMoney(37.333, 'EUR', 'en')).toBe('€37.33');
    expect(formatMoney(119.999, 'EUR', 'en')).toBe('€120');
    expect(formatMoney(1200, 'USD', 'en', { compact: true })).toBe('$1.2K');
  });

  it('gives each currency its own decimals', () => {
    expect(formatMoney(1250.5, 'JPY', 'en')).toBe('¥1,251');
    expect(formatMoney(12.5, 'KWD', 'en')).toContain('12.500');
  });

  it.each([
    ['12,50', 12.5],
    ['12.50', 12.5],
    [' 49,9 ', 49.9],
    ['50,', 50],
    [',5', 0.5],
    ['1.200', 1200],
    ['0.125', 0.125],
    ['1.200,50', 1200.5],
    ['1,200.50', 1200.5],
    ['1.234.567', 1234567],
    ['1 200,5', 1200.5],
    ["1'200.5", 1200.5],
    ['-3', -3],
    ['', null],
    ['abc', undefined],
    ['12€', undefined],
    [',', undefined],
    ['1,5,5', undefined],
    ['1.2,50.3', undefined],
  ])('reads "%s" as %s', (text, amount) => {
    expect(readAmount(text, 'es')).toBe(amount);
  });

  it.each([
    ['es', '40,505', undefined],
    ['es', '40.505', 40505],
    ['de', '40,505', undefined],
    ['fr', '40,505', undefined],
    ['en', '40.505', undefined],
    ['en', '1,200', 1200],
    ['en', '1,200,000', 1200000],
    ['es', '0,125', 0.125],
  ])('in "%s", reads "%s" as %s', (locale, text, amount) => {
    expect(readAmount(text, locale)).toBe(amount);
  });

  it.each([
    ['12.500', 12.5],
    ['12,500', 12.5],
    ['1.200,500', 1200.5],
    ['1.200.000', 1200000],
    ['120', 120],
  ])('reads "%s" as %s in a currency with three decimals', (text, amount) => {
    expect(readAmount(text, 'es', 3)).toBe(amount);
  });

  it('writes an amount to edit without thousands marks', () => {
    expect(amountText(1200.5, 'de')).toBe('1200,5');
    expect(amountText(1200.5, 'en')).toBe('1200.5');
    expect(amountText(90, 'fr')).toBe('90');
  });

  it('picks round axis steps that reach past the largest amount', () => {
    expect(moneyTicks(0)).toEqual([0]);
    expect(moneyTicks(1000)).toEqual([0, 500, 1000]);
    expect(moneyTicks(1450)).toEqual([0, 500, 1000, 1500]);
    expect(moneyTicks(70)).toEqual([0, 25, 50, 75]);
  });

  it("knows what a student pays: their option, or the term's default if it is gone", () => {
    const term = {
      price_unit: 'month' as const,
      prices: [
        { price_unit: 'month' as const, price: 40 },
        { price_unit: 'quarter' as const, price: 110 },
      ],
    };
    expect(priceUnitOf({ price_unit: 'quarter' }, term)).toBe('quarter');
    expect(priceUnitOf({ price_unit: 'week' }, term)).toBe('month');
    expect(priceUnitOf({ price_unit: null }, term)).toBe('month');
    expect(priceUnitOf({ price_unit: null }, undefined)).toBeUndefined();
  });

  it("writes amounts in the school's currency and the reader's language", () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const money = TestBed.runInInjectionContext(() => schoolMoney());
    const { school } = TestBed.inject(SessionService);
    expect(money(20)).toBe(formatMoney(20, 'EUR', 'es'));
    school.set(schoolData({ currency: 'JPY' }));
    expect(money(20)).toBe(formatMoney(20, 'JPY', 'es'));
  });
});
