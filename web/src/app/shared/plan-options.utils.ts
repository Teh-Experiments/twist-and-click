import { PriceOption, PriceUnit, Term } from '../core/school.model';
import { SelectOption } from './forms/select/select.component';
import { priceOptions } from './money.utils';

/**
 * What one class costs in a term for each way of paying it offers: the
 * class's own price where it has one, else the term's.
 */
export function classPriceOptions(term: Term | undefined, classId: number | null): PriceOption[] {
  const own = (term?.class_prices ?? []).filter((p) => p.dance_class_id === classId);
  return priceOptions(term).map((o) => own.find((p) => p.price_unit === o.price_unit) ?? o);
}

/** What one student pays: with a partner in the class, half of the price for a couple where there is one. */
export function priceEach(option: PriceOption, withPartner: boolean): number {
  return withPartner && option.couple_price != null ? option.couple_price / 2 : option.price;
}

/** The ways of paying as options of an <app-select>, each with what this student pays. */
export function planChoices(
  options: PriceOption[],
  money: (amount: number) => string,
  withPartner = false,
): SelectOption<PriceUnit>[] {
  return options.map((o) => ({
    value: o.price_unit,
    key: `setup.term.units.${o.price_unit}`,
    detail: money(priceEach(o, withPartner)),
  }));
}
