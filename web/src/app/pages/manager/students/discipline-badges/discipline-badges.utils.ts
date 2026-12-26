import { Student } from '../../../../core/school.model';
import { Colourable, disciplineTint } from '../../../../shared/discipline-colour.utils';

/** A discipline as a small round badge: its name, one or two letters and its colour. */
export interface DisciplineBadge {
  id: number;
  name: string;
  /** One or two capital letters, different from every other discipline's. */
  short: string;
  tint: string;
  /** The levels of the student's classes in it, easiest first. */
  levels?: readonly string[];
  /** The term the student took it in, when it is not the list's (the term before). */
  before?: string;
}

/**
 * A badge for each discipline, in the order given. The letters are the
 * initials of the first two words ("Lindy hop" LH, "West Coast Swing" WC) or
 * the first two letters of a single word ("Balboa" BA). When another
 * discipline already has them, the first letter goes with a later one
 * ("Salsa" SA, then "Samba" SM). Older disciplines (lower ids) choose first,
 * so adding a discipline never changes the letters of those already there.
 */
export function disciplineBadges(
  disciplines: readonly (Colourable & { name: string })[],
): Map<number, DisciplineBadge> {
  const taken = new Set<string>();
  const shorts = new Map<number, string>();
  for (const d of [...disciplines].sort((a, b) => a.id - b.id)) {
    const short = candidates(d.name).find((c) => !taken.has(c)) ?? '?';
    taken.add(short);
    shorts.set(d.id, short);
  }
  return new Map(
    disciplines.map((d) => [
      d.id,
      { id: d.id, name: d.name, short: shorts.get(d.id)!, tint: disciplineTint(d) },
    ]),
  );
}

/** A student's badges, in the order of the badges (the disciplines' order). */
export function badgesFor(
  ids: readonly number[] | undefined,
  badges: Map<number, DisciplineBadge>,
): DisciplineBadge[] {
  const mine = new Set(ids ?? []);
  return [...badges.values()].filter((b) => mine.has(b.id));
}

/**
 * A student's badges in the list: the disciplines of their classes in the
 * list's term, with the levels. With none there, those they took in the
 * term before, marked with its name.
 */
export function studentBadges(
  s: Pick<Student, 'discipline_ids' | 'class_levels' | 'previous_discipline_ids'>,
  badges: Map<number, DisciplineBadge>,
  previousTerm?: string | null,
): DisciplineBadge[] {
  if (!s.discipline_ids?.length && s.previous_discipline_ids?.length && previousTerm) {
    return badgesFor(s.previous_discipline_ids, badges).map((b) => ({
      ...b,
      before: previousTerm,
    }));
  }
  const levels = s.class_levels ?? [];
  return badgesFor(s.discipline_ids, badges).map((b) => ({
    ...b,
    levels: levels.filter((l) => l.discipline_id === b.id).map((l) => l.name),
  }));
}

/** A badge's tooltip for a class this term: "Lindy hop · Intermediate 2". */
export function badgeLabel(b: DisciplineBadge): string {
  return b.levels?.length ? `${b.name} · ${b.levels.join(', ')}` : b.name;
}

/** The letters a name could use, best first. */
function candidates(name: string): string[] {
  const words = name
    .split(/[\s\-_/.,&+]+/)
    .map((w) => [...w].filter((ch) => /[\p{L}\p{N}]/u.test(ch)).join(''))
    .filter(Boolean);
  const letters = [...words.join('')];
  if (!letters.length) return [];
  const first = letters[0];
  const out = words.length > 1 ? [words[0][0] + words[1][0]] : [];
  for (const later of letters.slice(1)) out.push(first + later);
  if (letters.length === 1) out.push(first);
  for (let n = 2; n <= 9; n++) out.push(first + n);
  return [...new Set(out.map((c) => c.toLocaleUpperCase()))];
}
