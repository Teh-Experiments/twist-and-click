import { RenewalPreview, RenewalStudent, Term } from '../../../../core/school.model';

/** The students to tick together: those not in the new term yet, and those already in it. */
export interface RenewalGroup {
  key: 'missing' | 'renewed';
  students: RenewalStudent[];
}

export function renewalGroups(students: RenewalStudent[]): RenewalGroup[] {
  const groups: RenewalGroup[] = [
    { key: 'missing', students: students.filter((s) => !s.renewed) },
    { key: 'renewed', students: students.filter((s) => s.renewed) },
  ];
  return groups.filter((g) => g.students.length);
}

/**
 * Who starts ticked: everyone while the new term is empty. Once people are
 * signing up for it, only those who have: the rest have not said yes.
 */
export function startsTicked(preview: RenewalPreview): Set<number> {
  return new Set(preview.students.filter((s) => preview.term_empty || s.renewed).map((s) => s.id));
}

/** The term to copy from: the last one before the target, or else any other. */
export function termBefore(target: Term, others: Term[]): Term | undefined {
  return (
    others
      .filter((t) => t.starts_on < target.starts_on)
      .sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] ?? others[0]
  );
}
