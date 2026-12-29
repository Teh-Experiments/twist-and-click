import { ClassWithCounts } from '../../../../core/school.model';
import { countKey } from '../../../../shared/labels.utils';

type Filled = Pick<ClassWithCounts, 'capacity' | 'counts' | 'expected'>;

/**
 * Does it have as many students as it takes, or more? Those expected to go on
 * from the term before count, as in the waiting lists. One that takes any
 * number is never full.
 */
export function isFull(c: Filled): boolean {
  return !!c.capacity && c.counts.total + (c.expected ?? 0) >= c.capacity;
}

/** How many students it has over the limit, of those enrolled. */
export function overLimit(c: Filled, total = c.counts.total): number {
  return c.capacity ? Math.max(0, total - c.capacity) : 0;
}

/**
 * "8 of 20 places", "Full: 20 of 20 places", "Full: 15 of 20 places, 5 more
 * kept for those going on" or "22 students, 2 over the limit of 20": the text
 * and what goes in it. Null for a class that takes any number.
 */
export function placesText(
  c: Filled,
): { key: string; params: { n: number; max: number; over: number; expected: number } } | null {
  if (!c.capacity) return null;
  const over = overLimit(c);
  const { total } = c.counts;
  const expected = c.expected ?? 0;
  const full = total < c.capacity ? countKey('fullExpected', expected) : 'full';
  const key = over ? 'overCapacity' : isFull(c) ? full : countKey('places', total);
  return { key: `enrolments.${key}`, params: { n: total, max: c.capacity, over, expected } };
}
