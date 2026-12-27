import { IncomeStats } from '../../../../core/school.model';

type TermDates = Pick<IncomeStats['terms'][number]['term'], 'starts_on' | 'ends_on'>;

/** The calendar quarter of the year (1 to 4) a term falls inside, or null when it is in more than one. */
export function quarterOf(term: TermDates, year: number): number | null {
  const [first, last] = [term.starts_on, term.ends_on].map((date) =>
    date.startsWith(`${year}-`) ? Math.ceil(Number(date.slice(5, 7)) / 3) : null,
  );
  return first === last ? first : null;
}

/**
 * Whether the year's terms are its quarters: each inside one, and no two in
 * the same. Then each term's income is its quarter's, and a list by quarter
 * would only repeat the one by term.
 */
export function termsAreQuarters(st: Pick<IncomeStats, 'year' | 'terms'>): boolean {
  const quarters = st.terms.map((t) => quarterOf(t.term, st.year));
  return !quarters.includes(null) && new Set(quarters).size === quarters.length;
}

/** Whether a term's own name already starts with its quarter: "T1 2026", "Q1". */
export function namesQuarter(name: string, quarter: number): boolean {
  return new RegExp(`^[tq]${quarter}\\b`, 'i').test(name.trim());
}
