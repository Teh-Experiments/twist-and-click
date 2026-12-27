import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { incomeStats } from '../../../../../testing/fixtures';
import { provideTestApp } from '../../../../../testing/providers';
import { IncomeService } from './income.service';

describe('IncomeService', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    return TestBed.inject(IncomeService);
  }

  it('averages the months that bring money in', () => {
    const s = setup();
    // Six months bring money in: 2100 / 6.
    expect(s.totals(incomeStats())).toEqual({
      enrolled: 1200,
      projected: 900,
      all: 2100,
      perMonth: 350,
    });
    expect(s.totals(incomeStats({ months: [] })).perMonth).toBe(0);
  });

  it('splits the columns by discipline, past eight as “other”', () => {
    const s = setup();
    const st = incomeStats();
    expect(s.series(st)).toEqual([
      { key: 1, label: 'Lindy Hop' },
      { key: 2, label: 'Balboa' },
      { key: 3, label: 'Shag' },
    ]);
    expect(s.points(st, '2027-02')[0].parts).toEqual([
      { key: 1, value: 300, extra: 0 },
      { key: 2, value: 100, extra: 0 },
    ]);
    const many = incomeStats({
      disciplines: Array.from({ length: 10 }, (_, i) => ({
        id: i + 1,
        name: `D${i + 1}`,
        enrolled: 0,
        projected: 0,
        students: 0,
      })),
      months: incomeStats().months.map((m) => ({
        ...m,
        disciplines: [
          { id: 1, enrolled: 10, projected: 0 },
          { id: 9, enrolled: 5, projected: 1 },
          { id: 10, enrolled: 2, projected: 0 },
        ],
      })),
    });
    const series = s.series(many);
    expect(series).toHaveLength(8);
    expect(series[7]).toEqual({ key: -1, label: 'income.otherDisciplines' });
    const chosen = incomeStats({
      disciplines: [
        { id: 1, name: 'Lindy', colour: '#123456', enrolled: 0, projected: 0, students: 0 },
      ],
    });
    expect(s.series(chosen)).toEqual([{ key: 1, label: 'Lindy', colour: '#123456' }]);
    expect(s.points(many, '')[0].parts).toEqual([
      { key: 1, value: 10, extra: 0 },
      { key: -1, value: 7, extra: 1 },
    ]);
    const cols = s.disciplineColumns('EUR', true);
    expect(cols.map((c) => c.key)).toEqual([
      'discipline',
      'students',
      'enrolled',
      'projected',
      'total',
    ]);
    expect(cols[0].value(st.disciplines[1])).toBe('Balboa');
    expect(cols[4].value(st.disciplines[0])).toBe(1800);
  });

  it('draws each month as a column and picks out this one', () => {
    const points = setup().points(incomeStats(), '2027-02');
    expect(points).toHaveLength(12);
    expect(points[1]).toEqual(
      expect.objectContaining({
        value: 400,
        extra: 0,
        marked: true,
        count: 10,
        countExtra: 0,
      }),
    );
    expect(points[0].marked).toBe(false);
    // The students who have not renewed yet are on top of the ones enrolled.
    expect(points[3]).toEqual(expect.objectContaining({ count: 0, countExtra: 10 }));
    expect(points[6].countExtra).toBe(0);
  });

  it('writes money in the school currency in its tables', () => {
    const s = setup();
    const st = incomeStats();
    const quarter = s.quarterColumns('EUR', true);
    expect(quarter.map((c) => c.key)).toEqual([
      'quarter',
      'students',
      'enrolled',
      'projected',
      'total',
    ]);
    expect(quarter[0].text!(st.quarters[0])).toBe('income.quarterName');
    expect(quarter[4].text!(st.quarters[1])).toContain('900');
    const terms = s.termColumns('EUR', true);
    expect(terms.slice(2).map((c) => c.key)).toEqual([
      'students',
      'enrolments',
      'enrolled',
      'projected',
      'total',
    ]);
    expect(terms[0].detail!(st.terms[1])).toBe('income.toRenew.other');
    // Who pays which way, when there is more than one.
    expect(terms[0].detail!(st.terms[0])).toBe('income.plans.month · income.plans.quarter');
    expect(terms[0].detail!({ ...st.terms[0], plans: [] })).toBeNull();
    expect(
      terms[0].detail!({
        ...st.terms[0],
        plans: [],
        bundles: [
          { name: 'Mini', students: 3 },
          { name: 'Pass', students: 1 },
        ],
      }),
    ).toBe('income.bundleStudents · income.bundleStudents');
    expect(terms[0].detail!({ ...st.terms[0], plans: [], couples: 2 })).toBe(
      'income.couples.other',
    );
    expect(terms[0].note!(st.terms[0])).toEqual({
      key: 'income.unpricedNote',
      params: { n: 2 },
      tone: 'warning',
    });
    expect(terms[0].note!(st.terms[1])).toBeNull();
    expect(terms[1].text!(st.terms[1])).toBe('—');
    // Each option, in the usual order of units, and who pays which.
    expect(terms[1].text!(st.terms[0])).toBe('setup.term.per.quarter · setup.term.per.month');
    expect(terms[1].value(st.terms[0])).toBe(110);
    expect(terms[1].value(st.terms[1])).toBeNull();
    expect(terms[4].text!(st.terms[0])).toContain('1200');
    expect(terms[4].text!(st.terms[1])).not.toContain('900');
    expect(terms[5].text!(st.terms[1])).toContain('900');
    // With nothing left to confirm, one money column: the total.
    expect(
      s
        .termColumns('EUR', false)
        .slice(4)
        .map((c) => c.key),
    ).toEqual(['total']);
    expect(s.classColumns('EUR', false).map((c) => c.key)).toEqual(['class', 'students', 'total']);
    expect(s.classColumns('EUR', false)[2].value(st.classes[0])).toBe(1200);
    const classes = s.classColumns('EUR', true);
    expect(classes[0].value(st.classes[0])).toContain('Lindy Hop');
    expect(classes[0].link!(st.classes[0])).toEqual({
      path: ['/manager/stats/classes', 10],
      query: undefined,
    });
    expect(classes[4].value(st.classes[0])).toBe(2100);
    expect(classes[4].text!(st.classes[1])).toContain('0,50');
  });

  it('counts students and enrolments apart, and says who is in when others may renew', () => {
    const s = setup();
    const [first] = incomeStats().terms;
    const students = (projected: boolean) =>
      s.termColumns('EUR', projected).find((c) => c.key === 'students')!;
    expect(students(false).value(first)).toBe(7);
    expect(students(false).label).toBe('income.students');
    expect(students(true).label).toBe('income.studentsConfirmed');
  });

  it('starts a term’s name with its quarter when the terms are the quarters', () => {
    const s = setup();
    const instant = vi.spyOn(TestBed.inject(TranslateService), 'instant');
    const [first] = incomeStats().terms;
    const named = (name: string) => ({ ...first, term: { ...first.term, name } });
    const name = s.termColumns('EUR', false, 2027)[0];
    expect(name.text!(named('ene – mar 2027'))).toBe('income.quarterTerm');
    expect(instant).toHaveBeenCalledWith('income.quarterTerm', { n: 1, term: 'Ene – mar 2027' });
    // A name that says it already, and terms that are not the quarters.
    expect(name.text!(named('Q1 2027'))).toBe('Q1 2027');
    expect(s.termColumns('EUR', false)[0].text!(named('ene – mar 2027'))).toBe('ene – mar 2027');
  });

  it('downloads the months and the classes as one spreadsheet', async () => {
    const files: { name: string; blob: Blob }[] = [];
    let blob: Blob;
    Object.assign(URL, {
      createObjectURL: (b: Blob) => ((blob = b), 'blob:csv'),
      revokeObjectURL: () => {},
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      files.push({ name: this.download, blob });
    });
    setup().export(incomeStats());
    expect(files[0].name).toBe('income-2027.csv');
    const content = await files[0].blob.text();
    expect(content).toContain(';10;400;0;400;EUR');
    expect(content).toContain('Lindy Hop Beginners;10;1200;900;2100;EUR');
    click.mockRestore();
  });
});
