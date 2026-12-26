import { student } from '../../../../../testing/fixtures';
import { disciplineBadges } from '../discipline-badges/discipline-badges.utils';
import { invitable, remindable, statusKey, studentsCsv, uninvited } from './students-actions.utils';

describe('students actions utils', () => {
  const lola = student({ id: 1, name: 'Lola', enrolments_count: 2 });
  const nora = student({ id: 2, name: 'Nora', enrolments_count: 0 });
  const eva = student({ id: 3, name: 'Eva', invitation_pending: true, enrolments_count: 0 });
  const pepe = student({ id: 4, name: 'Pepe', active: false, invitation_pending: true });
  const rosa = student({ id: 5, name: 'Rosa', never_invited: true });
  const names = (rows: { name: string }[]) => rows.map((s) => s.name);

  it('picks who a reminder or an invitation can go to', () => {
    expect(names(remindable([lola, nora, eva, pepe]))).toEqual(['Nora', 'Eva']);
    expect(names(invitable([lola, nora, eva, pepe, rosa]))).toEqual(['Eva']);
    expect(names(uninvited([lola, nora, eva, pepe, rosa]))).toEqual(['Rosa']);
    expect(uninvited([student({ active: false, never_invited: true })])).toEqual([]);
  });

  it('names the status the list shows', () => {
    expect([lola, nora, eva, pepe, rosa].map(statusKey)).toEqual([
      'students.filters.enrolled',
      'students.filters.noClasses',
      'students.pending',
      'setup.accountInactive',
      'students.neverInvited',
    ]);
  });

  it('writes a row per student with the disciplines, levels and figures', () => {
    const badges = disciplineBadges([
      { id: 1, name: 'Lindy hop' },
      { id: 2, name: 'Solo jazz' },
    ]);
    const t = (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key;
    const rows = studentsCsv(
      [
        student({
          name: 'Lola',
          phone: '600',
          discipline_ids: [1, 2],
          class_levels: [
            { discipline_id: 1, name: 'Open' },
            { discipline_id: 1, name: 'Advanced' },
          ],
          enrolments_count: 3,
          absences_count: 1,
          previous_discipline_ids: [1],
        }),
        student({ name: 'Nora', enrolments_count: 0, previous_discipline_ids: [2, 1] }),
      ],
      badges,
      t,
      'Summer',
    );
    expect(rows[0]).toEqual([
      'students.columns.name',
      'auth.email',
      'students.phone',
      'students.columns.status',
      'students.columns.disciplines',
      'students.classes',
      'students.absences',
      'students.csvBefore:{"term":"Summer"}',
    ]);
    expect(rows[1]).toEqual([
      'Lola',
      'eva@example.com',
      '600',
      'students.filters.enrolled',
      'Lindy hop: Open, Advanced; Solo jazz',
      3,
      1,
      'Lindy hop',
    ]);
    expect(rows[2].slice(4)).toEqual(['', 0, 0, 'Lindy hop; Solo jazz']);
    expect(studentsCsv([nora], badges, t, null)[0].length).toBe(7);
  });
});
