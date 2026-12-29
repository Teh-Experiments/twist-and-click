import { HttpErrorResponse } from '@angular/common/http';
import { PRICE_UNITS, PriceOption, PriceUnit } from '../../../../core/school.model';

/** A price for each way of paying; empty = none for it. */
export type UnitPrices = Record<PriceUnit, number | null>;

export const isSet = (v: number | null | undefined): v is number => v !== null && v !== undefined;

/** A price for each unit, from a list of the ones set: the price each, or the one for a couple. */
export function byUnit(list: PriceOption[], price: 'price' | 'couple_price' = 'price'): UnitPrices {
  const out = Object.fromEntries(PRICE_UNITS.map((u) => [u, null])) as UnitPrices;
  for (const p of list) out[p.price_unit] = p[price] ?? null;
  return out;
}

/**
 * The server names prices by their place in the lists sent
 * ("options.1.price"); the form has them by unit ("options.quarter").
 */
export function byUnitErrors(err: unknown, sent: PriceUnit[]): unknown {
  if (!(err instanceof HttpErrorResponse) || !err.error?.errors) return err;
  const errors = err.error.errors as Record<string, string[]>;
  const renamed = Object.entries(errors).map(([path, messages]) => [
    path
      .replace(/visit_price$/, 'visit')
      .replace(/^options\.(\d+)\.price$/, (_, i) => `options.${sent[+i]}`)
      .replace(/^options\.(\d+)\.couple_price$/, (_, i) => `couples.${sent[+i]}`)
      .replace(
        /^(classes|bundles)\.(\d+)\.prices\.(\d+)\.price$/,
        (_, list, c, i) => `${list}.${c}.prices.${sent[+i]}`,
      )
      .replace(
        /^classes\.(\d+)\.prices\.(\d+)\.couple_price$/,
        (_, c, i) => `classes.${c}.couples.${sent[+i]}`,
      ),
    messages,
  ]);
  return new HttpErrorResponse({
    status: err.status,
    error: { ...err.error, errors: Object.fromEntries(renamed) },
  });
}
