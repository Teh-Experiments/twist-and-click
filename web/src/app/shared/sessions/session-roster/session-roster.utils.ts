import {
  CoveringStudent,
  DanceRole,
  RosterSession,
  RosterStudent,
} from '../../../core/school.model';

export interface RoleColumn {
  role: DanceRole | null;
  /** Translation key of the column heading. */
  label: string;
  students: RosterStudent[];
  covering: CoveringStudent[];
}

/**
 * Coming students in a column per role, with those covering an open spot
 * inside the role they took. Classes without partner roles get one column.
 */
export function rosterColumns(s: RosterSession): RoleColumn[] {
  const coming = s.students.filter((st) => !st.absence);
  if (!s.class.discipline.partnered) {
    return [
      {
        role: null,
        label: s.status === 'cancelled' ? 'session.expected' : 'session.coming',
        students: coming,
        covering: s.covering,
      },
    ];
  }
  const cols: RoleColumn[] = [
    { role: 'leader', label: 'session.leaders', students: [], covering: [] },
    { role: 'follower', label: 'session.followers', students: [], covering: [] },
  ];
  const both = coming.filter((st) => st.role === 'both');
  const none = coming.filter((st) => !st.role);
  if (both.length)
    cols.push({ role: 'both', label: 'session.bothRoles', students: both, covering: [] });
  if (none.length) cols.push({ role: null, label: 'session.noRole', students: none, covering: [] });
  for (const col of cols.slice(0, 2)) {
    col.students = coming.filter((st) => st.role === col.role);
    col.covering = s.covering.filter((c) => c.role === col.role);
  }
  return cols;
}
