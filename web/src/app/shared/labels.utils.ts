import { ClassTimes, RoleTally, ScheduleChange, Term } from '../core/school.model';
import { addMinutes, formatDate, weekdayNames } from './dates.utils';

/** The term running today, else the next one, else the most recent one. */
export function currentTerm(terms: Term[], today: string): Term | undefined {
  return (
    terms.find((t) => t.starts_on <= today && t.ends_on >= today) ??
    [...terms]
      .filter((t) => t.starts_on > today)
      .sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0] ??
    [...terms].sort((a, b) => b.ends_on.localeCompare(a.ends_on))[0]
  );
}

export const ROLES = ['leader', 'follower', 'both'] as const;

/**
 * The translation key for a count: `key.one` for 1, `key.other` for anything
 * else (ngx-translate has no plurals, and the app's languages only need these
 * two). French says "0 élève", as for one, so there `key.one` is for 0 too:
 * its texts write the number with its parameter, never as "1".
 */
export function countKey(key: string, n: number): string {
  const one = n === 1 || (n === 0 && document.documentElement.lang === 'fr');
  return `${key}.${one ? 'one' : 'other'}`;
}

/** How many have no role, as when a class danced alone gets partners: only the total has them. */
export function withoutRole(t: RoleTally): number {
  return t.total - t.leader - t.follower - t.both;
}

/** The parts of a class that name it. */
interface NamedClass {
  discipline: { name: string };
  level: { name: string };
}

/** A class on its own, as a title: "Lindy Hop · Beginners". */
export function classTitle(c: NamedClass): string {
  return `${c.discipline.name} · ${c.level.name}`;
}

/** A class inside a sentence or a longer label: "Lindy Hop Beginners". */
export function className(c: NamedClass): string {
  return `${c.discipline.name} ${c.level.name}`;
}

/** When a weekly class starts, in short: "Tue 19:00". */
export function weeklyStart(c: { weekday: number; starts_at: string }, lang: string): string {
  return `${weekdayNames(lang, 'short')[c.weekday - 1]} ${c.starts_at}`;
}

/** A weekly class in a list to choose from: "Tue 19:00 · Lindy Hop Beginners". */
export function classLabel(
  c: NamedClass & { weekday: number; starts_at: string },
  lang: string,
): string {
  return `${weeklyStart(c, lang)} · ${className(c)}`;
}

/** When a weekly class is: "Martes 19:00–20:00". */
export function weeklyTime(c: Omit<ClassTimes, 'room'>, lang: string): string {
  const end = addMinutes(c.starts_at, c.duration_minutes);
  return `${weekdayNames(lang)[c.weekday - 1]} ${c.starts_at}–${end}`;
}

/** "Lindy Hop Beginners, Martes 19:00–20:00 (Leader)" for each class. */
export function classesWithRole(
  classes: { class: NamedClass & Omit<ClassTimes, 'room'>; role: string | null }[],
  lang: string,
  translate: (key: string) => string,
): string[] {
  return classes.map(({ class: c, role }) => {
    const name = `${className(c)}, ${weeklyTime(c, lang)}`;
    return role ? `${name} (${translate(`roles.${role}`)})` : name;
  });
}

/** The texts of a change to come: "5 de febrero" and "Jueves 20:30–21:30, Sala B". */
export function changeTexts(
  change: ScheduleChange | null | undefined,
  lang: string,
): { date: string; times: string } | null {
  if (!change) return null;
  return {
    date: formatDate(change.from_date, lang, { day: 'numeric', month: 'long' }),
    times: `${weeklyTime(change, lang)}, ${change.room.name}`,
  };
}
