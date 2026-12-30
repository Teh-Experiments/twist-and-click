import { inject } from '@angular/core';
import { LanguageService } from '../core/language.service';
import { SessionService } from '../core/session.service';
import { Enrolment, PRICE_UNITS, PriceOption, PriceUnit, Term } from '../core/school.model';

/** How many decimals a currency has: two for most, none for yen, three for the Kuwaiti dinar. */
export function currencyDecimals(currency: string): number {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 2
  );
}

/**
 * Amounts of money in the school's currency. Whole amounts show no cents
 * ("120 €"), others the currency's decimals ("37,33 €"; none in yen); `compact` shortens big ones
 * for chart axes ("1,2 mil €").
 */
export function formatMoney(
  amount: number,
  currency: string,
  locale: string,
  options: { compact?: boolean } = {},
): string {
  const decimals = currencyDecimals(currency);
  const whole = Number.isInteger(Number(amount.toFixed(decimals)));
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(options.compact
      ? { notation: 'compact', maximumFractionDigits: 1 }
      : { minimumFractionDigits: whole ? 0 : decimals, maximumFractionDigits: decimals }),
  }).format(amount);
}

/** Writes amounts in the school's currency, as the reader's language does: `money = schoolMoney()`, then `money(120)`. */
export function schoolMoney(): (amount: number) => string {
  const session = inject(SessionService);
  const language = inject(LanguageService);
  return (amount) => formatMoney(amount, session.currency(), language.current());
}

/**
 * A price as somebody typed it: with a comma or a point for the cents,
 * "1.200,50" or "1,200.50". Three digits after a lone separator are thousands
 * ("1.200" in Spanish, "1,200" in English), as no price has three decimals,
 * except in a currency that does (`decimals`): there "12.500" is twelve and a
 * half. After the mark the language writes cents with ("40,505" in Spanish)
 * they are a slip, not forty thousand. Null when empty, undefined when it is
 * not an amount.
 */
export function readAmount(text: string, locale: string, decimals = 2): number | null | undefined {
  const typed = text.replace(/[\s'’]/g, '');
  if (!typed) return null;
  if (!/^-?\d*([.,]\d+)*[.,]?$/.test(typed) || !/\d/.test(typed)) return undefined;
  const marks = typed.match(/[.,]/g) ?? [];
  const last = marks.at(-1);
  const at = last ? typed.lastIndexOf(last) : typed.length;
  const mixed = marks.some((m) => m !== last);
  const thousands =
    !mixed &&
    (marks.length > 1 || (decimals < 3 && typed.length - at === 4 && !/^-?0*[.,]/.test(typed)));
  if (thousands && marks.length === 1 && last === decimalMark(locale)) return undefined;
  const whole = thousands ? typed : typed.slice(0, at);
  const cents = thousands ? '' : typed.slice(at + 1);
  // Every group after the first has three digits, or it is a slip ("1,5,5").
  const groups = whole.split(/[.,]/);
  if (groups.slice(1).some((g) => g.length !== 3)) return undefined;
  return Number(`${groups.join('') || '0'}.${cents || '0'}`);
}

/** What a language writes before the cents: "," in Spanish, "." in English. */
function decimalMark(locale: string): string | undefined {
  return new Intl.NumberFormat(locale).formatToParts(0.5).find((part) => part.type === 'decimal')
    ?.value;
}

/** An amount to edit in a box, as the language writes it: "12,5", without thousands marks. */
export function amountText(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 4 }).format(
    amount,
  );
}

/** Round amounts for an axis from 0 up past `max`: 0 and three more steps of 1, 2 or 5 × 10ⁿ. */
export function moneyTicks(max: number): number[] {
  if (max <= 0) return [0];
  const rough = max / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** A term's price options in the usual order of units (term, quarter, month, week, class). */
export function priceOptions(term: Pick<Term, 'prices'> | undefined): PriceOption[] {
  return [...(term?.prices ?? [])].sort(
    (a, b) => PRICE_UNITS.indexOf(a.price_unit) - PRICE_UNITS.indexOf(b.price_unit),
  );
}

/** The option a student pays: theirs if the term still offers it, else the term's default. */
export function priceUnitOf(
  e: Pick<Enrolment, 'price_unit'>,
  term: Pick<Term, 'prices' | 'price_unit'> | undefined,
): PriceUnit | undefined {
  const offered = term?.prices.some((o) => o.price_unit === e.price_unit);
  return e.price_unit && offered ? e.price_unit : (term?.price_unit ?? undefined);
}
