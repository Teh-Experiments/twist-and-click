import { ActivityItem, ProgressWeek, StudentProgress } from '../../../core/models/progress.model';
import { addDays, formatDate } from '../../../shared/dates.utils';
import { Colourable, disciplineTint } from '../../../shared/discipline-colour.utils';

/** Time danced, in words: "45 min" under an hour, then hours with one decimal at most ("1,5 h"). */
export function duration(minutes: number, lang: string): string {
  if (minutes < 60) return `${minutes} min`;
  return `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(minutes / 60)} h`;
}

/** A share between 0 and 1 as a whole percentage; a dash when there is none. */
export function percent(share: number | null | undefined): string {
  return share === null || share === undefined ? '–' : `${Math.round(share * 100)}%`;
}

/** The colour of a dance style; none for a recovery, which has no class. */
export function styleTint(style: Colourable | null | undefined): string | null {
  return style?.id ? disciplineTint(style) : null;
}

export type DayState = 'danced' | 'missed' | 'holiday' | 'empty';

/** One class of a day with more than one: its style's colour, filled when danced. */
export interface DaySlice {
  tint: string | null;
  danced: boolean;
}

/** The most classes one square splits into; more are rare and still listed when picked. */
export const MAX_SLICES = 4;

/** One square of the activity calendar. */
export interface GridDay {
  date: string;
  state: DayState;
  /** The dance style's colour when danced or missed; null without one. */
  tint: string | null;
  /** Classes danced that day. */
  danced: number;
  /**
   * With two classes or more on the day, one stripe each in the order they
   * started, so a square shows how many and which styles; empty otherwise.
   */
  slices: DaySlice[];
  holiday: string | null;
  today: boolean;
  /** After today: not drawn. */
  future: boolean;
  items: ActivityItem[];
}

export interface GridWeek {
  week: string;
  /** The month's short name, on the first week and where the month changes. */
  month: string;
  days: GridDay[];
}

/**
 * The activity calendar: one column per week, Monday first, each day with
 * what the student did. Dancing wins over a missed class on the same day; a
 * holiday shows only on days with nothing else.
 */
export function activityGrid(activity: StudentProgress['activity'], lang: string): GridWeek[] {
  const weeks: GridWeek[] = [];
  let lastMonth = '';
  for (let monday = activity.from; monday <= activity.to; monday = addDays(monday, 7)) {
    const days = Array.from({ length: 7 }, (_, i): GridDay => {
      const date = addDays(monday, i);
      const items = activity.days.filter((d) => d.date === date);
      const danced = items.filter((d) => d.outcome === 'danced');
      const holiday =
        activity.holidays.find((h) => h.starts_on <= date && h.ends_on >= date)?.name ?? null;
      // The colour of a class they danced, before a recovery's or a missed class's.
      const shown = danced.find((d) => d.discipline) ?? danced[0] ?? items[0];
      return {
        date,
        state: danced.length ? 'danced' : items.length ? 'missed' : holiday ? 'holiday' : 'empty',
        tint: styleTint(shown?.discipline),
        danced: danced.length,
        slices: items.length > 1 ? daySlices(items) : [],
        holiday,
        today: date === activity.to,
        future: date > activity.to,
        items,
      };
    });
    const month = monday.slice(0, 7);
    weeks.push({
      week: monday,
      month: month === lastMonth ? '' : formatDate(monday, lang, { month: 'short' }),
      days,
    });
    lastMonth = month;
  }
  return weeks;
}

/** A day's classes as stripes, earliest first (a recovery, with no time, last). */
function daySlices(items: ActivityItem[]): DaySlice[] {
  return [...items]
    .sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99'))
    .slice(0, MAX_SLICES)
    .map((item) => ({ tint: styleTint(item.discipline), danced: item.outcome === 'danced' }));
}

/** One column of the weekly bars. */
export interface BarWeek {
  week: string;
  label: string;
  danced: number;
  /** Its height against the busiest week, 0 to 100. */
  height: number;
  /** From the bottom up, one piece per dance style; no name for recoveries. */
  pieces: { id: number; name: string | null; tint: string | null; danced: number; share: number }[];
}

/** The weekly bars: each week's classes danced, stacked by dance style. */
export function weeklyBars(
  weeks: ProgressWeek[],
  lang: string,
  styles: (Colourable & { name: string })[] = [],
): BarWeek[] {
  const max = Math.max(1, ...weeks.map((w) => w.danced));
  return weeks.map((w) => ({
    week: w.week,
    label: formatDate(w.week, lang, { day: 'numeric', month: 'short' }),
    danced: w.danced,
    height: (w.danced / max) * 100,
    pieces: w.parts.map((p) => {
      const style = styles.find((s) => s.id === p.id);
      return {
        id: p.id,
        name: style?.name ?? null,
        tint: styleTint(style ?? p),
        danced: p.danced,
        share: (p.danced / w.danced) * 100,
      };
    }),
  }));
}

/** A colour of the last weeks' calendar and bars, and what it stands for. */
export interface LegendStyle {
  /** 0 for recoveries, which have no dance style. */
  id: number;
  name: string | null;
  tint: string | null;
}

/**
 * The dance styles drawn in the last weeks, danced or missed, in the order
 * of the student's styles, and the recoveries last when there are any.
 */
export function legendStyles(
  progress: Pick<StudentProgress, 'styles' | 'activity' | 'weeks'>,
): LegendStyle[] {
  const drawn = new Set<number>([
    ...progress.activity.days.map((d) => d.discipline?.id ?? 0),
    ...progress.weeks.flatMap((w) => w.parts.map((p) => p.id)),
  ]);
  const styles: LegendStyle[] = progress.styles
    .filter((s) => drawn.has(s.id))
    .map((s) => ({ id: s.id, name: s.name, tint: styleTint(s) }));
  return drawn.has(0) ? [...styles, { id: 0, name: null, tint: null }] : styles;
}
