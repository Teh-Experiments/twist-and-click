/** Helpers for plain calendar dates written as "YYYY-MM-DD". */

export function toIsoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The date ("YYYY-MM-DD") of an instant in a time zone. An unknown zone falls
 * back to the device's own.
 */
export function isoDateIn(ms: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(ms);
  } catch {
    return toIsoDate(new Date(ms));
  }
}

/** Whole days from one date to another (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / 86_400_000);
}

/** Parses "YYYY-MM-DD" as a local date at noon, which is safe across daylight saving changes. */
export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(iso: string, days: number): string {
  const d = fromIsoDate(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

/** Monday of the week containing the date. */
export function startOfWeek(iso: string): string {
  const day = fromIsoDate(iso).getDay(); // 0 = Sunday
  return addDays(iso, -((day + 6) % 7));
}

/** Weekday names in the given language, Monday first (index 0 = ISO weekday 1). */
export function weekdayNames(lang: string, style: 'long' | 'short' = 'long'): string[] {
  const fmt = new Intl.DateTimeFormat(lang, { weekday: style });
  // 2024-01-01 was a Monday.
  return Array.from({ length: 7 }, (_, i) => capitalize(fmt.format(new Date(2024, 0, 1 + i, 12))));
}

export function formatDate(
  iso: string,
  lang: string,
  opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  return new Intl.DateTimeFormat(lang, opts).format(fromIsoDate(iso));
}

/** Short weekday and day number of a date, without the dot some languages put: "mar" and "22". */
export function dayParts(iso: string, lang: string): { weekday: string; day: string } {
  return {
    weekday: formatDate(iso, lang, { weekday: 'short' }).replace('.', ''),
    day: String(fromIsoDate(iso).getDate()),
  };
}

/** "HH:MM" plus minutes, as "HH:MM". */
export function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * A UTC instant shown as wall-clock time in the school's time zone, e.g. "lun 21 dic, 15:00".
 * The hour is always out of 24, in English too, like the times of the classes ("20:00").
 */
export function formatInstant(
  iso: string,
  lang: string,
  timeZone: string,
  opts: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  },
): string {
  return new Intl.DateTimeFormat(lang, { ...opts, timeZone, hourCycle: 'h23' }).format(
    new Date(iso),
  );
}

/** "in 3 hours", "dentro de 2 días": how far an instant is from now, in the largest sensible unit. */
export function relativeFrom(iso: string, lang: string, now = Date.now()): string {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60000);
  const fmt = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const abs = Math.abs(minutes);
  if (abs >= 48 * 60) return fmt.format(Math.round(minutes / (24 * 60)), 'day');
  if (abs >= 120) return fmt.format(Math.round(minutes / 60), 'hour');
  return fmt.format(minutes, 'minute');
}

/**
 * "tomorrow", "in 3 days": how far a date is from today, counted in days of
 * the calendar. On Monday morning a class on Wednesday evening is in 2 days,
 * though 60 hours would round to 3.
 */
export function relativeDay(date: string, lang: string, today: string): string {
  const fmt = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  return fmt.format(daysBetween(today, date), 'day');
}

/**
 * From one month to another, in short: "Jan 2026" when both are the same
 * month, "Jan – Jun 2026" within a year, "Oct 2025 – Mar 2026" across years.
 */
export function monthRange(from: string, to: string, lang: string): string {
  const full = (date: string) => formatDate(date, lang, { month: 'short', year: 'numeric' });
  if (from.slice(0, 7) === to.slice(0, 7)) return full(from);
  const start =
    from.slice(0, 4) === to.slice(0, 4) ? formatDate(from, lang, { month: 'short' }) : full(from);
  return `${start} – ${full(to)}`;
}

/**
 * Whether a term's name says its months already ("Enero–marzo 2027"), so that
 * monthRange() beside it would say the same again. The school names its terms
 * in its own language, which may not be the one on screen.
 */
export function namesMonths(name: string, from: string, to: string, langs: readonly string[]) {
  const plain = (text: string) =>
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f.]/g, '')
      .toLowerCase();
  const words = plain(name);
  return (
    words.includes(to.slice(0, 4)) &&
    langs.some((lang) =>
      [from, to].every((day) => words.includes(plain(formatDate(day, lang, { month: 'short' })))),
    )
  );
}

/** Whether one moment comes after another, however the API writes each ("...Z" or "...+00:00"). */
export function isLater(a: string, b: string): boolean {
  return Date.parse(a) > Date.parse(b);
}
