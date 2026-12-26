import { DanceRole, Student } from '../core/school.model';

/**
 * The role to start from when enrolling a student: the one they last had in
 * that discipline, or the only one they have anywhere. Null when there is
 * nothing to go by, so the manager has to choose.
 */
export function usualRole(
  student: Pick<Student, 'roles' | 'enrolments'>,
  disciplineId: number,
): DanceRole | null {
  const roles = student.roles ?? rolesOf(student);
  const same = roles.find((r) => r.discipline_id === disciplineId);
  if (same) return same.role;
  const all = new Set(roles.map((r) => r.role));
  return all.size === 1 ? roles[0].role : null;
}

/** From their enrolments (the student's page), the latest term first. */
function rolesOf(
  student: Pick<Student, 'enrolments'>,
): { discipline_id: number; role: DanceRole }[] {
  return [...(student.enrolments ?? [])]
    .sort((a, b) => (b.term?.starts_on ?? '').localeCompare(a.term?.starts_on ?? ''))
    .flatMap((e) =>
      e.role && e.class ? [{ discipline_id: e.class.discipline.id, role: e.role }] : [],
    );
}
