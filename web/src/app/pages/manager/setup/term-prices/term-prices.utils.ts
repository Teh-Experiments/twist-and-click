import { HttpErrorResponse } from '@angular/common/http';
import {
  PRICE_UNITS,
  PriceOption,
  PriceUnit,
  TermPrices,
  TermPricesInput,
} from '../../../../core/school.model';

/** A price for each way of paying; empty = none for it. */
export type UnitPrices = Record<PriceUnit, number | null>;

export const isSet = (v: number | null | undefined): v is number => v !== null && v !== undefined;

/** A price for each unit, from a list of the ones set: the price each, or the one for a couple. */
export function byUnit(list: PriceOption[], price: 'price' | 'couple_price' = 'price'): UnitPrices {
  const out = Object.fromEntries(PRICE_UNITS.map((u) => [u, null])) as UnitPrices;
  for (const p of list) out[p.price_unit] = p[price] ?? null;
  return out;
}

interface BundleRow {
  name: string;
  classes: number;
  prices: UnitPrices;
}

/** The form: what is typed in each box. */
export interface PricesModel {
  /** The term's price for each unit; empty = not offered. */
  options: UnitPrices;
  /** What two partners pay together; empty = the price each. */
  couples: UnitPrices;
  price_unit: PriceUnit;
  /** Prices for several weekly classes together, per unit (empty = none for it). */
  bundles: BundleRow[];
  /** What coming to a single class costs without being enrolled; empty = no price for it. */
  visit: number | null;
  classes: {
    dance_class_id: number;
    prices: UnitPrices;
    couples: UnitPrices;
    visit: number | null;
  }[];
}

/** The form as a term's prices were saved; empty until they are loaded. */
export function pricesModel(saved: TermPrices | undefined): PricesModel {
  return {
    options: byUnit(saved?.options ?? []),
    couples: byUnit(saved?.options ?? [], 'couple_price'),
    price_unit: saved?.term.price_unit ?? 'month',
    bundles: (saved?.bundles ?? []).map((b) => ({
      name: b.name,
      classes: b.classes,
      prices: byUnit(b.prices),
    })),
    visit: saved?.visit_price ?? null,
    classes: (saved?.classes ?? []).map((c) => ({
      dance_class_id: c.class.id,
      prices: byUnit(c.prices),
      couples: byUnit(c.prices, 'couple_price'),
      visit: c.visit_price,
    })),
  };
}

/**
 * What to save: only the ways of paying the term has a price for (`offered`),
 * and bundles for the ones that can have them (`bundled`).
 */
export function pricesInput(
  model: PricesModel,
  offered: PriceUnit[],
  bundled: PriceUnit[],
  price_unit: PriceUnit | null,
): TermPricesInput {
  const { options, couples, visit, classes, bundles } = model;
  return {
    options: offered.map((u) => ({
      price_unit: u,
      price: options[u] as number,
      couple_price: couples[u] ?? null,
    })),
    price_unit,
    visit_price: visit,
    // Plain rows: the form tags each row for tracking.
    classes: classes.map((c) => ({
      dance_class_id: c.dance_class_id,
      visit_price: c.visit,
      prices: offered.map((u) => ({
        price_unit: u,
        price: c.prices[u] ?? null,
        couple_price: isSet(c.prices[u]) ? (c.couples[u] ?? null) : null,
      })),
    })),
    bundles: (bundled.length ? bundles : []).map((b) => ({
      name: b.name.trim(),
      classes: Number(b.classes),
      prices: bundled.map((u) => ({ price_unit: u, price: b.prices[u] ?? null })),
    })),
  };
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
