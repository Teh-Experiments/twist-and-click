import { discipline, student, term } from '../../../../testing/fixtures';
import { autoColour } from '../../../shared/discipline-colour.utils';
import {
  ariaSort,
  disciplineOptions,
  filterStudents,
  inDisciplines,
  matchesFilter,
  nextSort,
  parseFilter,
  parseId,
  parseIds,
  parseSort,
  searchStudents,
  sortParam,
  sortStudents,
  tabCounts,
  termOptions,
  visibleFilters,
} from './students-list.utils';

describe('students list utils', () => {
  const lola = student({ id: 1, name: 'Lola', enrolments_count: 2, absences_count: 1 });
  const ana = student({ id: 2, name: 'Ana', enrolments_count: 3, absences_count: 4 });
  const pepe = student({ id: 3, name: 'pepe', active: false, enrolments_count: 1 });
  const eva = student({ id: 4, name: 'Eva', invitation_pending: true, enrolments_count: 0 });
  const nora = student({ id: 5, name: 'Nora', enrolments_count: 0, previous_discipline_ids: [2] });
  const all = [lola, ana, pepe, eva, nora];
  const names = (rows: { name: string }[]) => rows.map((s) => s.name);

  it('finds a student by name, email or phone, accents aside', () => {
    const rows = [
      student({ id: 6, name: 'Álvaro Ruiz', email: 'al@example.com', phone: '600 123 456' }),
      student({ id: 7, name: 'Bea Gil', email: 'bea_100%@example.com', phone: null }),
    ];
    const found = (typed: string) => names(searchStudents(rows, typed));
    expect(found(' ALVARO ')).toEqual(['Álvaro Ruiz']);
    expect(found('123')).toEqual(['Álvaro Ruiz']);
    expect(found('_100%')).toEqual(['Bea Gil']);
    expect(found('')).toEqual(['Álvaro Ruiz', 'Bea Gil']);
    expect(found('nobody')).toEqual([]);
  });

  it('puts each student in the tabs they belong to', () => {
    const tab = (f: Parameters<typeof matchesFilter>[1]) =>
      names(all.filter((s) => matchesFilter(s, f)));
    expect(tab('all')).toEqual(['Lola', 'Ana', 'pepe', 'Eva', 'Nora']);
    expect(tab('enrolled')).toEqual(['Lola', 'Ana', 'pepe']);
    expect(tab('noClasses')).toEqual(['Eva', 'Nora']);
    expect(tab('notRenewed')).toEqual(['Nora']);
    expect(tab('pending')).toEqual(['Eva']);
    expect(tab('notInvited')).toEqual([]);
    expect(matchesFilter(student({ never_invited: true }), 'notInvited')).toBe(true);
    expect(matchesFilter(student({ never_invited: true, active: false }), 'notInvited')).toBe(
      false,
    );
    expect(tab('inactive')).toEqual(['pepe']);
  });

  it('keeps students who take any of the chosen disciplines, everyone when none is chosen', () => {
    const lindy = student({ discipline_ids: [1, 2] });
    const none = student({ discipline_ids: [] });
    expect(inDisciplines(lindy, [])).toBe(true);
    expect(inDisciplines(none, [])).toBe(true);
    expect(inDisciplines(lindy, [2, 5])).toBe(true);
    expect(inDisciplines(lindy, [5])).toBe(false);
    expect(inDisciplines(student(), [1])).toBe(false);
  });

  it('on the not renewed tab, matches the disciplines of the term before', () => {
    const was = student({ discipline_ids: [], previous_discipline_ids: [3] });
    expect(inDisciplines(was, [3])).toBe(false);
    expect(inDisciplines(was, [3], 'notRenewed')).toBe(true);
    expect(inDisciplines(student(), [3], 'notRenewed')).toBe(false);
    expect(names(filterStudents(all, [2], 'notRenewed'))).toEqual(['Nora']);
    expect(filterStudents(all, [1], 'notRenewed')).toEqual([]);
  });

  it('shows not renewed only with a term before, and not invited only with someone to invite', () => {
    expect(visibleFilters(true, false)).toContain('notRenewed');
    expect(visibleFilters(true, false)).not.toContain('notInvited');
    expect(visibleFilters(false, true)).toContain('notInvited');
    expect(visibleFilters(false, false)).toEqual([
      'all',
      'enrolled',
      'noClasses',
      'pending',
      'inactive',
    ]);
  });

  it('sorts by name either way, or by a figure with names breaking ties', () => {
    expect(names(sortStudents(all, null, 'es'))).toEqual(names(all));
    expect(names(sortStudents(all, { key: 'name', dir: 'asc' }, 'es'))).toEqual([
      'Ana',
      'Eva',
      'Lola',
      'Nora',
      'pepe',
    ]);
    expect(names(sortStudents(all, { key: 'classes', dir: 'desc' }, 'es'))).toEqual([
      'Ana',
      'Lola',
      'pepe',
      'Eva',
      'Nora',
    ]);
    expect(names(sortStudents(all, { key: 'absences', dir: 'asc' }, 'es')).slice(0, 3)).toEqual([
      'Eva',
      'Nora',
      'pepe',
    ]);
  });

  it('starts names A to Z and figures highest first, and turns the order round', () => {
    expect(nextSort(null, 'name')).toEqual({ key: 'name', dir: 'asc' });
    expect(nextSort(null, 'classes')).toEqual({ key: 'classes', dir: 'desc' });
    expect(nextSort({ key: 'classes', dir: 'desc' }, 'classes')).toEqual({
      key: 'classes',
      dir: 'asc',
    });
    expect(nextSort({ key: 'name', dir: 'asc' }, 'absences').dir).toBe('desc');
    expect(ariaSort(null, 'name')).toBe('none');
    expect(ariaSort({ key: 'name', dir: 'asc' }, 'name')).toBe('ascending');
    expect(ariaSort({ key: 'name', dir: 'desc' }, 'name')).toBe('descending');
    expect(ariaSort({ key: 'name', dir: 'desc' }, 'classes')).toBe('none');
  });

  it('counts the students of the chosen disciplines in each tab', () => {
    expect(tabCounts(all, [])).toEqual({
      all: 5,
      enrolled: 3,
      noClasses: 2,
      notRenewed: 1,
      notInvited: 0,
      pending: 1,
      inactive: 1,
    });
    expect(tabCounts(all, [2]).notRenewed).toBe(1);
    expect(tabCounts(all, [2]).all).toBe(0);
  });

  it('marks the current term among the terms to pick', () => {
    const options = termOptions(
      [term({ id: 8, name: 'Winter' }), term({ id: 7, name: 'Autumn' })],
      7,
    );
    expect(options).toEqual([
      { value: 8, label: 'Winter' },
      { value: 7, key: 'students.currentTerm', params: { name: 'Autumn' } },
    ]);
  });

  it('offers active disciplines, and inactive ones only while taken (now or the term before) or chosen', () => {
    const disciplines = [
      discipline({ id: 1, name: 'Balboa' }),
      discipline({ id: 2, name: 'Shag', active: false }),
      discipline({ id: 3, name: 'Charleston', active: false }),
      discipline({ id: 4, name: 'Old style', active: false }),
    ];
    const rows = [
      student({ discipline_ids: [2] }),
      student({ previous_discipline_ids: [3] }),
      student(),
    ];
    const options = disciplineOptions(disciplines, rows, [4]);
    expect(options.map((o) => o.label)).toEqual(['Balboa', 'Shag', 'Charleston', 'Old style']);
    expect(options[0]).toEqual({ value: 1, label: 'Balboa', tint: autoColour(1) });
  });

  it('reads the state from the address, ignoring what it does not know', () => {
    expect(parseFilter('pending')).toBe('pending');
    expect(parseFilter('nope')).toBe('all');
    expect(parseFilter(undefined)).toBe('all');
    expect(parseId('7')).toBe(7);
    expect(parseId('0')).toBeNull();
    expect(parseId('x')).toBeNull();
    expect(parseIds('3, 1,x,3,-2')).toEqual([3, 1]);
    expect(parseIds(undefined)).toEqual([]);
    expect(parseSort('classes-desc')).toEqual({ key: 'classes', dir: 'desc' });
    expect(parseSort('name-up')).toBeNull();
    expect(parseSort('colour-asc')).toBeNull();
    expect(parseSort(undefined)).toBeNull();
    expect(sortParam({ key: 'absences', dir: 'asc' })).toBe('absences-asc');
    expect(sortParam(null)).toBeNull();
  });
});
