import { CoverStudent } from '../../../../core/school.model';
import { plainText } from '../../../../shared/lists.utils';

export interface CoverGroup {
  key: 'good' | 'other' | 'unavailable';
  students: CoverStudent[];
}

/** The fewer reasons against someone the better, then by name. */
const bestFirst = (a: CoverStudent, b: CoverStudent) =>
  a.reasons.length - b.reasons.length || a.name.localeCompare(b.name);

/**
 * Who to show: those who suit the class and, when asked for, while searching
 * or when nobody suits it, everyone else. Empty groups are left out.
 */
export function coverGroups(
  students: CoverStudent[],
  search: string,
  everyone: boolean,
): CoverGroup[] {
  const q = plainText(search);
  const found = students.filter((s) => plainText(s.name).includes(q));
  const all = everyone || !!q || !students.some((s) => s.fit === 'good');
  return (['good', 'other', 'unavailable'] as const)
    .filter((key) => all || key === 'good')
    .map((key) => ({ key, students: found.filter((s) => s.fit === key).sort(bestFirst) }))
    .filter((g) => g.students.length);
}
