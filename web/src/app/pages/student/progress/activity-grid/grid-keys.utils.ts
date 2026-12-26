import { addDays } from '../../../../shared/dates.utils';

/**
 * Where a key goes from one day of the calendar of squares: up and down to
 * the day before and after, left and right a week back and on (or the nearest
 * day past it, as days with nothing are skipped), Home and End to the ends.
 * Undefined for any other key, or with nowhere to go.
 */
export function dayByKey(
  days: string[],
  from: string | undefined,
  key: string,
): string | undefined {
  if (!from) return undefined;
  const before = (limit: string) => days.filter((d) => d <= limit).at(-1);
  const after = (limit: string) => days.find((d) => d >= limit);
  switch (key) {
    case 'ArrowUp':
      return before(addDays(from, -1));
    case 'ArrowDown':
      return after(addDays(from, 1));
    case 'ArrowLeft':
      return before(addDays(from, -7));
    case 'ArrowRight':
      return after(addDays(from, 7));
    case 'Home':
      return days[0];
    case 'End':
      return days.at(-1);
    default:
      return undefined;
  }
}
