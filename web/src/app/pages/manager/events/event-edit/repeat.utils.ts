import { addDays, fromIsoDate, toIsoDate } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { DateForm, emptyDate } from './event-form.utils';

export type RepeatEvery = 'week' | 'fortnight' | 'month';

/** The most dates one repeat adds. */
export const MAX_REPEATS = 52;

/**
 * The days of a series from `from` until `until` (both included): every
 * week, every two weeks, or every month on the same weekday as the first
 * (the second Friday, or the last Sunday when the first is a month's last).
 */
export function repeatDays(every: RepeatEvery, from: string, until: string): string[] {
  const days: string[] = [];
  if (!from || !until || until < from) return days;
  if (every !== 'month') {
    const step = every === 'week' ? 7 : 14;
    for (let d = from; d <= until && days.length < MAX_REPEATS; d = addDays(d, step)) days.push(d);
    return days;
  }
  const first = fromIsoDate(from);
  const weekday = first.getDay();
  const nth = Math.ceil(first.getDate() / 7);
  const last = addDays(from, 7).slice(0, 7) !== from.slice(0, 7);
  for (let m = 0; days.length < MAX_REPEATS; m++) {
    const day = nthWeekday(first.getFullYear(), first.getMonth() + m, weekday, last ? -1 : nth);
    if (day > until) break;
    days.push(day);
  }
  return days;
}

/**
 * The nth weekday (0 = Sunday) of a month, -1 for the last. Only the first
 * four are asked for by number: a fifth one is always its month's last.
 */
function nthWeekday(year: number, month: number, weekday: number, nth: number): string {
  if (nth < 0) {
    const d = new Date(year, month + 1, 0, 12);
    d.setDate(d.getDate() - ((d.getDay() - weekday + 7) % 7));
    return toIsoDate(d);
  }
  const d = new Date(year, month, 1, 12);
  d.setDate(1 + ((weekday - d.getDay() + 7) % 7) + (nth - 1) * 7);
  return toIsoDate(d);
}

interface RepeatForm {
  every: RepeatEvery;
  from: string;
  until: string;
  starts_at: string;
  ends_at: string;
}

/**
 * The Repeat helper: asks how often, from when, until when and at what
 * time, starting from the event's last date, or today when it has none.
 * Returns the dates to add, those the event does not have already, or
 * undefined when the manager closes it.
 */
export async function repeatDates(
  dialogs: DialogService,
  today: string,
  dates: DateForm[],
): Promise<DateForm[] | undefined> {
  const last = dates[dates.length - 1];
  const from = last?.starts_on || today;
  return openForm(dialogs, {
    title: 'events.repeat.title',
    fields: [
      {
        key: 'every',
        label: 'events.repeat.every',
        type: 'select',
        required: true,
        options: (['week', 'fortnight', 'month'] as const).map((v) => ({
          value: v,
          label: `events.repeat.${v}`,
        })),
        hint: 'events.repeat.monthHint',
      },
      { key: 'from', label: 'events.repeat.from', type: 'date', required: true },
      {
        key: 'until',
        label: 'events.repeat.until',
        type: 'date',
        required: true,
        notBefore: 'from',
      },
      { key: 'starts_at', label: 'events.form.from', type: 'time' },
      { key: 'ends_at', label: 'events.form.to', type: 'time' },
    ],
    value: {
      every: 'week',
      from,
      until: addDays(from, 91),
      starts_at: last?.starts_at ?? '',
      ends_at: last?.ends_at ?? '',
    },
    save: async (v: RepeatForm) => {
      const days = repeatDays(v.every, v.from, v.until).filter(
        (day) => !dates.some((d) => d.starts_on === day),
      );
      return days.map((d) => ({
        ...emptyDate(d),
        starts_at: v.starts_at ?? '',
        ends_at: v.starts_at ? (v.ends_at ?? '') : '',
      }));
    },
  });
}
