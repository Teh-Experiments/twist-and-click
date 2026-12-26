/**
 * What a form changes in what it was opened with. Sending only that leaves
 * alone what someone else has saved since.
 */
export function changesOf<T extends object>(now: T, before: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(now).filter(([key, value]) => !same(value, before[key as keyof T])),
  ) as Partial<T>;
}

/** The same values, lists too. */
export function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
