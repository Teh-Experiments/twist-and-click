import {
  ClassSummary,
  ClassWithCounts,
  RenewingStudent,
  Term,
  TermDates,
} from '../../../../core/school.model';
import { addDays, fromIsoDate, toIsoDate } from '../../../../shared/dates.utils';
import { plainText } from '../../../../shared/lists.utils';
import { RoleGap } from '../enrolments.service';
import { overLimit } from '../full-class/full-class.utils';

/** Fewer students than these make a class worth a look. */
export const FEW_STUDENTS = 4;

export type Answer = 'unanswered' | 'stays' | 'leaves';

/** Being in the new term already counts as going on, whatever is marked. */
export function answerOf(s: RenewingStudent): Answer {
  if (s.enrolled || s.going_on) return 'stays';
  return s.going_on === false ? 'leaves' : 'unanswered';
}

export interface AnswerGroup {
  key: Answer;
  students: RenewingStudent[];
}

/** The students by what they answered, those without an answer first. */
export function answerGroups(students: RenewingStudent[], search = ''): AnswerGroup[] {
  const q = plainText(search);
  const found = students.filter((s) => plainText(s.name).includes(q));
  return (['unanswered', 'stays', 'leaves'] as const).map((key) => ({
    key,
    students: found.filter((s) => answerOf(s) === key),
  }));
}

/** Going on, not enrolled yet, and with a class that is still taught. */
export function toEnrol(students: RenewingStudent[]): RenewingStudent[] {
  return students.filter((s) => s.going_on && !s.enrolled && s.classes.some((c) => c.runs));
}

/** Classes that would go over their limit, and by how many, with those to enrol added. */
export function overfull(
  students: RenewingStudent[],
  classes: ClassWithCounts[],
): { c: ClassWithCounts; total: number; over: number }[] {
  // Not those where they are already, with a place from the waiting list: they are in its total.
  const ids = students.flatMap((s) =>
    s.classes.filter((c) => c.runs && !c.enrolled).map((c) => c.class.id),
  );
  return classes
    .map((c) => {
      const total = c.counts.total + ids.filter((id) => id === c.id).length;
      return { c, total, over: overLimit(c, total) };
    })
    .filter(({ c, total, over }) => over && total > c.counts.total);
}

/** A class of the new term worth a look: short of a role, with few students or with too many. */
export interface ClassCheck {
  c: ClassWithCounts;
  gap: RoleGap | null;
  few: boolean;
  over: boolean;
}

export function classChecks(
  classes: ClassWithCounts[],
  gap: (c: ClassWithCounts) => RoleGap | null,
): ClassCheck[] {
  return classes
    .filter((c) => c.active)
    .map((c) => ({
      c,
      gap: gap(c),
      few: c.counts.total < FEW_STUDENTS,
      over: overLimit(c) > 0,
    }))
    .filter((x) => x.gap || x.few || x.over);
}

/** A student and a class they joined after being enrolled in the new term, where they are not in it. */
export interface AddedLater {
  studentId: number;
  name: string;
  c: ClassSummary;
}

export function addedLater(students: RenewingStudent[]): AddedLater[] {
  return students.flatMap((s) =>
    s.classes
      .filter((c) => c.added_later)
      .map((c) => ({ studentId: s.id, name: s.name, c: c.class })),
  );
}

const MONTHS: Record<Term['period'], number> = { monthly: 1, bimonthly: 2, quarterly: 3 };

/** What the form of the term after this one starts with: the day after it ends, and as long. */
export function termAfter(term: TermDates): Pick<Term, 'starts_on' | 'ends_on' | 'period'> {
  const starts_on = addDays(term.ends_on, 1);
  const end = fromIsoDate(starts_on);
  end.setMonth(end.getMonth() + MONTHS[term.period]);
  return { starts_on, ends_on: addDays(toIsoDate(end), -1), period: term.period };
}
