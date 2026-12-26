import { classSummary, sessionDetail } from '../../../../testing/fixtures';
import { rosterColumns } from './session-roster.utils';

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

  it('uses one column for classes without partner roles', () => {
    const detail = sessionDetail({
      class: classSummary({ discipline: { id: 2, name: 'Tango', partnered: false } }),
    });
    const cols = rosterColumns(detail);
    expect(cols.length).toBe(1);
    expect(cols[0].students.length).toBe(4);
    expect(cols[0].covering.length).toBe(1);
  });
});
