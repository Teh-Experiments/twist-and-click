import { HolidayPreview } from '../../../../core/school.model';
import { formatDate } from '../../../../shared/dates.utils';

/**
 * The visitors of the dates a holiday changes, each with their day ("Ana (Tue,
 * Jan 12)"), or nothing when there are none: the app can't write to them.
 */
export function untoldVisitors(preview: HolidayPreview | null, lang: string): string {
  return (preview?.visitors ?? [])
    .map(
      (v) =>
        `${v.name} (${formatDate(v.date, lang, { weekday: 'short', day: 'numeric', month: 'short' })})`,
    )
    .join(', ');
}
