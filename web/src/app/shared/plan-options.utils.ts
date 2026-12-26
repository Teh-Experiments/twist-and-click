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

/** The ways of paying as options of an <app-select>, each with its price. */
export function planChoices(
  options: PriceOption[],
  money: (amount: number) => string,
): SelectOption<PriceUnit>[] {
  return options.map((o) => ({
    value: o.price_unit,
    key: `setup.term.units.${o.price_unit}`,
    detail: money(o.price),
  }));
}
