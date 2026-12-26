import { ClassSummary } from '../../../core/school.model';
import { ClassDateState, MyClass, PastClass } from '../../../core/models/student-classes.model';
import { weeklyTime } from '../../../shared/labels.utils';

/** The student's classes grouped by term, in the order they come. */
export function byTerm(classes: MyClass[]): { term: string; items: MyClass[] }[] {
  const groups: { term: string; items: MyClass[] }[] = [];
  for (const c of classes) {
    const name = c.enrolment.term?.name ?? '';
    const group = groups.find((g) => g.term === name);
    if (group) group.items.push(c);
    else groups.push({ term: name, items: [c] });
  }
  return groups;
}

/** What they took before, grouped by term as it comes, with the days each group covers. */
export function pastByTerm(classes: PastClass[]) {
  const groups: { id: number; name: string; from: string; until: string; items: PastClass[] }[] =
    [];
  for (const c of classes) {
    const group = groups.find((g) => g.id === c.term.id);
    if (group) {
      group.items.push(c);
      if (c.from < group.from) group.from = c.from;
      if (c.until > group.until) group.until = c.until;
    } else groups.push({ ...c.term, from: c.from, until: c.until, items: [c] });
  }
  return groups;
}

/** When, where and with whom: "Martes 19:00–20:00 · Sala grande · Marta". */
export function classLine(c: ClassSummary, lang: string): string {
  return [weeklyTime(c, lang), c.room.name, c.teacher_name].filter(Boolean).join(' · ');
}

/** How a date is drawn and named in the legend: every way of missing a class looks the same. */
export type DateMark = 'danced' | 'missed' | 'cancelled' | 'away' | 'ahead';

export function markOf(state: ClassDateState): DateMark {
  return state === 'notice' || state === 'late' || state === 'no_show' ? 'missed' : state;
}
