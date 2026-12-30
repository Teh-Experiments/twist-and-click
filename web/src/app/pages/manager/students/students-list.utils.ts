import { Discipline, Student, Term } from '../../../core/school.model';
import { disciplineTint } from '../../../shared/discipline-colour.utils';
import { plainText } from '../../../shared/lists.utils';
import { SelectOption } from '../../../shared/forms/select/select.component';

/** The tabs over the students list. */
export type StudentFilter =
  'all' | 'enrolled' | 'noClasses' | 'notRenewed' | 'notInvited' | 'pending' | 'inactive';
export const STUDENT_FILTERS: readonly StudentFilter[] = [
  'all',
  'enrolled',
  'noClasses',
  'notRenewed',
  'notInvited',
  'pending',
  'inactive',
];

/**
 * The tabs to show: "not renewed" only when the list's term has one before
 * it, and "not invited" only when there is someone to invite.
 */
export function visibleFilters(
  hasPrevious: boolean,
  hasUninvited: boolean,
): readonly StudentFilter[] {
  return STUDENT_FILTERS.filter(
    (f) => (f !== 'notRenewed' || hasPrevious) && (f !== 'notInvited' || hasUninvited),
  );
}

export type SortKey = 'name' | 'classes' | 'absences';
export interface StudentSort {
  key: SortKey;
  dir: 'asc' | 'desc';
}
const SORT_KEYS: readonly SortKey[] = ['name', 'classes', 'absences'];

/**
 * Whether a student belongs in a tab. Classes are those of the list's term:
 * "enrolled" has at least one there, "no classes" is an active student with
 * none (for the next term, those who have not signed up yet), and "not
 * renewed" one of those who danced until the end of the term before.
 */
export function matchesFilter(s: Student, f: StudentFilter): boolean {
  switch (f) {
    case 'enrolled':
      return !!s.enrolments_count;
    case 'noClasses':
      return s.active && !s.enrolments_count;
    case 'notRenewed':
      return s.active && !s.enrolments_count && !!s.previous_discipline_ids?.length;
    case 'notInvited':
      return s.active && s.never_invited;
    case 'pending':
      return s.active && s.invitation_pending;
    case 'inactive':
      return !s.active;
    default:
      return true;
  }
}

/**
 * Whether a student takes classes of any of the disciplines; none chosen
 * lets everyone through. On the "not renewed" tab, those they took in the
 * term before.
 */
export function inDisciplines(s: Student, ids: readonly number[], f?: StudentFilter): boolean {
  const mine = (f === 'notRenewed' ? s.previous_discipline_ids : s.discipline_ids) ?? [];
  return !ids.length || mine.some((id) => ids.includes(id));
}

/** The students whose name, email or phone has what was typed, accents aside. */
export function searchStudents(rows: readonly Student[], typed: string): Student[] {
  const q = plainText(typed);
  return rows.filter((s) => plainText(`${s.name}\n${s.email}\n${s.phone ?? ''}`).includes(q));
}

/** The students on a tab, of the disciplines chosen. */
export function filterStudents(
  rows: readonly Student[],
  ids: readonly number[],
  f: StudentFilter,
): Student[] {
  return rows.filter((s) => inDisciplines(s, ids, f) && matchesFilter(s, f));
}

/**
 * The students in a sort order: names A to Z (or Z to A), or a figure,
 * names breaking ties. No sort keeps the list's own order (active first,
 * then by name).
 */
export function sortStudents(
  rows: readonly Student[],
  sort: StudentSort | null,
  locale: string,
): Student[] {
  if (!sort) return [...rows];
  const collator = new Intl.Collator(locale, { sensitivity: 'base' });
  const value = (s: Student) =>
    sort.key === 'classes' ? (s.enrolments_count ?? 0) : (s.absences_count ?? 0);
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort(
    (a, b) =>
      sign * (sort.key === 'name' ? collator.compare(a.name, b.name) : value(a) - value(b)) ||
      collator.compare(a.name, b.name),
  );
}

/** A click on a heading: names start A to Z, figures highest first; a second click turns it round. */
export function nextSort(current: StudentSort | null, key: SortKey): StudentSort {
  const first = key === 'name' ? 'asc' : 'desc';
  const dir = current?.key === key ? (current.dir === 'asc' ? 'desc' : 'asc') : first;
  return { key, dir };
}

export function ariaSort(
  current: StudentSort | null,
  key: SortKey,
): 'ascending' | 'descending' | 'none' {
  if (current?.key !== key) return 'none';
  return current.dir === 'asc' ? 'ascending' : 'descending';
}

/** How many students of the disciplines chosen each tab holds. */
export function tabCounts(
  rows: readonly Student[],
  ids: readonly number[],
): Record<StudentFilter, number> {
  return Object.fromEntries(
    STUDENT_FILTERS.map((f) => [f, filterStudents(rows, ids, f).length]),
  ) as Record<StudentFilter, number>;
}

/** The terms to pick from, the current one marked as such. */
export function termOptions(terms: readonly Term[], currentId?: number): SelectOption<number>[] {
  return terms.map((t) =>
    t.id === currentId
      ? { value: t.id, key: 'students.currentTerm', params: { name: t.name } }
      : { value: t.id, label: t.name },
  );
}

/**
 * The disciplines to filter by, in their colours: the active ones, and any
 * other a student in the list takes or the filter already holds.
 */
export function disciplineOptions(
  disciplines: readonly Discipline[],
  rows: readonly Student[],
  chosen: readonly number[],
): SelectOption<number>[] {
  const used = new Set([
    ...rows.flatMap((s) => [...(s.discipline_ids ?? []), ...(s.previous_discipline_ids ?? [])]),
    ...chosen,
  ]);
  return disciplines
    .filter((d) => d.active || used.has(d.id))
    .map((d) => ({ value: d.id, label: d.name, tint: disciplineTint(d) }));
}

/* The list's state in the address, so Back from a student returns to the same view. */

export function parseFilter(value: string | undefined): StudentFilter {
  return STUDENT_FILTERS.includes(value as StudentFilter) ? (value as StudentFilter) : 'all';
}

/** A positive whole number, else null. */
export function parseId(value: string | undefined): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** "3,1" -> [3, 1], skipping anything that is not an id. */
export function parseIds(value: string | undefined): number[] {
  return [
    ...new Set(
      (value ?? '')
        .split(',')
        .map((v) => parseId(v.trim()))
        .filter((n) => n !== null),
    ),
  ];
}

/** "classes-desc" -> { key: 'classes', dir: 'desc' }. */
export function parseSort(value: string | undefined): StudentSort | null {
  const [key, dir] = (value ?? '').split('-');
  if (!SORT_KEYS.includes(key as SortKey) || (dir !== 'asc' && dir !== 'desc')) return null;
  return { key: key as SortKey, dir };
}

export function sortParam(sort: StudentSort | null): string | null {
  return sort ? `${sort.key}-${sort.dir}` : null;
}
