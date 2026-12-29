import { Enrolment, PriceOption, PriceUnit, Term } from '../core/school.model';
import { SelectOption } from './forms/select/select.component';
import { priceOptions, priceUnitOf } from './money.utils';

/**
 * What one class costs in a term for each way of paying it offers: the
 * class's own price where it has one, else the term's.
 */
export function classPriceOptions(term: Term | undefined, classId: number | null): PriceOption[] {
  const own = (term?.class_prices ?? []).filter((p) => p.dance_class_id === classId);
  return priceOptions(term).map((o) => own.find((p) => p.price_unit === o.price_unit) ?? o);
}

/**
 * Does this class count towards the term's bundles, as Income charges it? Not
 * one with its own price for how they pay, nor one paid for as a couple.
 */
export function inBundle(e: Enrolment, term: Term | undefined): boolean {
  const unit = priceUnitOf(e, term);
  const own = (term?.class_prices ?? []).some(
    (p) => p.dance_class_id === e.dance_class_id && p.price_unit === unit,
  );
  const forTwo =
    !!e.partner && priceOptions(term).find((p) => p.price_unit === unit)?.couple_price != null;
  return !own && !forTwo && !!term?.bundles?.some((b) => b.price_unit === unit);
}

/**
 * Which of a student's enrolments, by id, a bundle is charged for, today or
 * later. As Income does it, the classes they have at once count together
 * however each is paid, in the way of paying of the one they joined first.
 */
export function bundledClasses(
  enrolments: Enrolment[],
  termOf: (e: Enrolment) => Term | undefined,
  today: string,
): Set<number> {
  const out = new Set<number>();
  const items = enrolments.flatMap((e) => {
    const term = termOf(e);
    if (!term || !inBundle(e, term)) return [];
    return [{ e, term, from: e.starts_on ?? term.starts_on, to: e.ends_on ?? term.ends_on }];
  });
  // A change of role starts another enrolment in the same class.
  const since = (i: (typeof items)[number]) =>
    items
      .filter((o) => o.term === i.term && o.e.dance_class_id === i.e.dance_class_id)
      .reduce((first, o) => (o.from < first ? o.from : first), i.from);
  // They only have more classes at once on a day when one begins.
  for (const { term, from } of items) {
    const day = from > today ? from : today;
    const present = items
      .filter((i) => i.term === term && i.from <= day && i.to >= day)
      .sort((a, b) => since(a).localeCompare(since(b)) || a.e.dance_class_id - b.e.dance_class_id);
    const classes = new Set(present.map((i) => i.e.dance_class_id)).size;
    const unit = present.length ? priceUnitOf(present[0].e, term) : null;
    if (term.bundles?.some((b) => b.price_unit === unit && b.classes <= classes))
      present.forEach((i) => out.add(i.e.id));
  }
  return out;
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
