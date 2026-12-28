import { ClassWithCounts } from '../../../../core/school.model';

type Filled = Pick<ClassWithCounts, 'capacity' | 'counts'>;

/** Does it have as many students as it takes, or more? One that takes any number is never full. */
export function isFull(c: Filled): boolean {
  return !!c.capacity && c.counts.total >= c.capacity;
}

/** How many students it has over the limit. */
export function overLimit(c: Filled, total = c.counts.total): number {
  return c.capacity ? Math.max(0, total - c.capacity) : 0;
}

/**
 * "8 of 20 places", "Full: 20 of 20 places" or "22 students, 2 over the limit
 * of 20": the text and what goes in it. Null for a class that takes any number.
 */
export function placesText(
  c: Filled,
): { key: string; params: { n: number; max: number; over: number } } | null {
  if (!c.capacity) return null;
  const over = overLimit(c);
  const key = over ? 'overCapacity' : isFull(c) ? 'full' : 'places';
  return { key: `enrolments.${key}`, params: { n: c.counts.total, max: c.capacity, over } };
}
