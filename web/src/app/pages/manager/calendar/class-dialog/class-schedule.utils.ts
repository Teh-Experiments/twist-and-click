import { DanceClass, DanceClassInput } from '../../../../core/school.model';

/** What a class changes from a date on; everything else changes at once. */
type Schedule = Pick<DanceClassInput, 'weekday' | 'starts_at' | 'room_id' | 'duration_minutes'>;
const SCHEDULE: (keyof Schedule)[] = ['weekday', 'starts_at', 'room_id', 'duration_minutes'];

/** Its first day is still to come: the date then moves its start. */
export function startsLater(c: DanceClass | undefined, today: string): boolean {
  return !!c?.starts_on && c.starts_on > today;
}

/**
 * The date the form opens with. An edit counts from today, or from the first
 * day of a class that has not started; a new class, from the week shown.
 */
export function openingDate(c: DanceClass | undefined, today: string, shown?: string): string {
  const later = c ? c.starts_on : shown;
  return later && later > today ? later : today;
}

/** Whether saving changes when or where the class is held. */
export function changesSchedule(
  c: DanceClass,
  value: { [K in keyof Schedule]: Schedule[K] | null } & { from: string },
  today: string,
): boolean {
  return (
    SCHEDULE.some((key) => c[key] !== value[key]) ||
    (startsLater(c, today) && value.from !== c.starts_on)
  );
}
