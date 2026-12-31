import { classSummary, sessionDetail, visitor } from '../../../../testing/fixtures';
import { rosterColumns, toldAbsence } from './session-roster.utils';

describe('rosterColumns', () => {
  it('puts coming students in a column per role, with those covering spots', () => {
    const cols = rosterColumns(sessionDetail());
    expect(cols.map((c) => [c.label, c.students.map((s) => s.name), c.covering.length])).toEqual([
      ['session.leaders', ['Pablo Díaz'], 1],
      ['session.followers', ['Clara Vega'], 0],
      ['session.bothRoles', ['Iván Sanz'], 0],
      ['session.noRole', ['Noa Prieto'], 0],
    ]);
  });

  it('leaves out the both and no-role columns when nobody is in them', () => {
    const detail = sessionDetail();
    detail.students = detail.students.filter((s) => s.role === 'leader' || s.role === 'follower');
    expect(rosterColumns(detail).length).toBe(2);
  });

  it('puts visitors in the column of their role, opening it when they are alone there', () => {
    const detail = sessionDetail({
      students: [],
      covering: [],
      visitors: [visitor(), visitor({ id: 81, role: 'both' }), visitor({ id: 82, role: null })],
    });
    expect(rosterColumns(detail).map((c) => [c.role, c.visitors.map((v) => v.id)])).toEqual([
      ['leader', [80]],
      ['follower', []],
      ['both', [81]],
      [null, [82]],
    ]);
    const solo = classSummary({
      discipline: { id: 2, name: 'Tango', partnered: false, colour: null },
    });
    expect(rosterColumns({ ...detail, class: solo })[0].visitors).toHaveLength(3);
  });

  it('uses one column for classes without partner roles', () => {
    const detail = sessionDetail({
      class: classSummary({ discipline: { id: 2, name: 'Tango', partnered: false, colour: null } }),
    });
    const cols = rosterColumns(detail);
    expect(cols.length).toBe(1);
    expect(cols[0].students.length).toBe(4);
    expect(cols[0].covering.length).toBe(1);
  });
});

describe('toldAbsence', () => {
  const [st] = sessionDetail().students;
  const missed = { ...st, absence: { id: 1, late: true, no_show: true } };
  const told = { ...st, absence: { id: 1, late: false, no_show: false } };

  it('says who is not coming, but no "Didn\'t come" on a date cancelled after all', () => {
    const held = sessionDetail();
    const off = sessionDetail({ status: 'cancelled' });
    expect(toldAbsence(held, { ...st, absence: null })).toBe(false);
    expect([toldAbsence(held, missed), toldAbsence(held, told)]).toEqual([true, true]);
    expect([toldAbsence(off, missed), toldAbsence(off, told)]).toEqual([false, true]);
  });
});
