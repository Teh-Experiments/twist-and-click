import {
  CoveringStudent,
  DanceRole,
  RosterSession,
  RosterStudent,
  SessionVisitor,
} from '../../../core/school.model';

export interface RoleColumn {
  role: DanceRole | null;
  /** Translation key of the column heading. */
  label: string;
  students: RosterStudent[];
  covering: CoveringStudent[];
  visitors: SessionVisitor[];
}

/**
 * Whether a student is among those not coming. Nobody missed a class that was
 * cancelled after all, so a "Didn't come" doesn't count there.
 */
export function toldAbsence(s: RosterSession, st: RosterStudent): boolean {
  return !!st.absence && !(s.status === 'cancelled' && st.absence.no_show);
}

/**
 * Coming students in a column per role, with those covering an open spot
 * inside the role they took and the visitors in theirs. Classes without partner roles get one column.
 */
export function rosterColumns(s: RosterSession): RoleColumn[] {
  const coming = s.students.filter((st) => !toldAbsence(s, st));
  if (!s.class.discipline.partnered) {
    return [
      {
        role: null,
        label: s.status === 'cancelled' ? 'session.expected' : 'session.coming',
        students: coming,
        covering: s.covering,
        visitors: s.visitors,
      },
    ];
  }
  const cols: RoleColumn[] = [
    { role: 'leader', label: 'session.leaders', students: [], covering: [], visitors: [] },
    { role: 'follower', label: 'session.followers', students: [], covering: [], visitors: [] },
  ];
  const both = coming.filter((st) => st.role === 'both');
  const none = coming.filter((st) => !st.role);
  const visitors = (role: DanceRole | null) => s.visitors.filter((v) => v.role === role);
  for (const [role, label, students] of [
    ['both', 'session.bothRoles', both],
    [null, 'session.noRole', none],
  ] as const) {
    if (students.length || visitors(role).length)
      cols.push({ role, label, students, covering: [], visitors: visitors(role) });
  }
  for (const col of cols.slice(0, 2)) {
    col.students = coming.filter((st) => st.role === col.role);
    col.covering = s.covering.filter((c) => c.role === col.role);
    col.visitors = visitors(col.role);
  }
  return cols;
}
