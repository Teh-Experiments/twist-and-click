import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { classStatsDetail, classSummary, termStats } from '../../../../testing/fixtures';
import { StatsColumn } from '../../../shared/stats-table/stats-table.model';
import { StatsDetailService } from './stats-detail.service';
import { StatsService } from './stats.service';

describe('StatsService', () => {
  let service: StatsService;
  let detail: StatsDetailService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    TestBed.inject(LanguageService).current.set('en');
    service = TestBed.inject(StatsService);
    detail = TestBed.inject(StatsDetailService);
  });

  it('turns the weeks into chart points', () => {
    const points = service.weekPoints(termStats());
    // Open spots taken become bars, and join the detail only in weeks that had some.
    expect(points[0]).toEqual({
      label: 'Nov 30',
      value: 0.9,
      bar: 2,
      detail: 'stats.weekClasses.other · stats.weekAbsences.other · stats.weekSpots.other',
    });
    expect(points[1].detail).toBe('stats.weekClasses.other · stats.weekAbsences.other');
    expect(service.weekPoints(null)).toEqual([]);
  });

  it('formats percentages and numbers in the interface language', () => {
    expect(service.pct(0.756)).toBe('76%');
    expect(service.pct(null)).toBe('—');
    expect(service.num(4.56)).toBe('5');
    expect(service.num(0.5)).toBe('1');
  });

  it('labels a class by day, time, discipline and level', () => {
    expect(service.classLabel(classSummary())).toBe('Tue 19:00 · Lindy Hop Beginners');
  });

  it('builds the columns of every statistics table', () => {
    const st = termStats();
    const d = classStatsDetail();
    /** Each cell of a row as the table shows it. */
    const show = <T>(columns: StatsColumn<T>[], row: T) =>
      columns.map((c) => [
        c.text ? c.text(row) : c.value(row),
        c.muted?.(row) ?? '',
        c.note?.(row)?.key ?? '',
        c.detail?.(row) ?? '',
        c.link?.(row)?.path.join('/') ?? '',
      ]);
    expect(show(service.classColumns(7), st.classes[0]).map((c) => c[0])).toEqual([
      'Tue 19:00 · Lindy Hop Beginners',
      0.9,
      4,
      4,
      1,
      '5 / 5',
      1,
      2,
    ]);
    expect(service.classColumns(7)[0].detail!(st.classes[0])).toBe(
      `stats.enrolled: ${st.classes[0].enrolled}`,
    );
    expect(show(service.classColumns(7), st.classes[1])[5][0]).toBe('—');
    expect(service.classColumns(7)[5].value(st.classes[0])).toBe(-0.5);
    expect(service.classColumns(7)[5].value(st.classes[1])).toBeNull();
    expect(show(service.studentColumns(7), st.students[0])[0][4]).toBe('/manager/students/20');
    expect(service.studentColumns(7)[0].link!(st.students[0])!.query).toEqual({
      tab: 'stats',
      term: 7,
    });
    // Nowhere, once their data was deleted.
    expect(service.studentColumns(7)[0].link!({ ...st.students[0], deleted: true })).toBeNull();
    const erased = { ...d.students[0], deleted: true };
    expect(detail.classStudentColumns(d)[0].link!(erased)).toBeNull();
    expect(show(service.studentColumns(7), st.students[0]).map((c) => c[0])).toEqual([
      'Eva Ruiz',
      0.7,
      10,
      3,
      2,
      1,
      0,
    ]);
    // One column per term, then this term's roles (both only because someone dances both).
    expect(service.enrolmentColumns(st).map((c) => c.label)).toEqual([
      'stats.class',
      'Summer',
      'Autumn',
      'stats.enrolledRole.leader',
      'stats.enrolledRole.follower',
      'stats.enrolledRole.both',
    ]);
    expect(show(service.enrolmentColumns(st), st.enrolments.rows[0]).map((c) => c[0])).toEqual([
      'Tue 19:00 · Lindy Hop Beginners',
      0,
      10,
      5,
      4,
      1,
    ]);
    expect(
      show(service.enrolmentColumns(st), st.enrolments.rows[1])
        .slice(3)
        .map((c) => c[0]),
    ).toEqual([null, null, null]);
    const noBoth = termStats();
    noBoth.enrolments.rows[0].roles!.both = 0;
    expect(service.enrolmentColumns(noBoth)).toHaveLength(5);
    const solo = termStats();
    solo.enrolments.rows = [solo.enrolments.rows[1]];
    expect(service.enrolmentColumns(solo)).toHaveLength(3);
    const sessions = show(detail.sessionColumns(d), d.sessions[0]);
    expect(sessions.map((c) => c[0])).toEqual(['Tue, Dec 1', 3, 1, 0, '2 / 1 +1', 1]);
    expect(sessions[4][2]).toBe('stats.missing.follower');
    expect(detail.sessionColumns(d)[4].value(d.sessions[0])).toBe(1);
    expect(show(detail.sessionColumns(d), d.sessions[1])[4]).toEqual(['2 / 1', '', '', '', '']);
    expect(detail.sessionColumns({ ...d, partnered: false }).length).toBe(4);
    const students = detail.classStudentColumns(d);
    expect(show(students, d.students[0])[0][3]).toContain('stats.joinedOn');
    expect(students.map((c) => c.value(d.students[2]))).toContain(null);
    expect(students[0].note!(d.students[1])!.key).toBe('setup.accountInactive');
    expect(students[0].note!(d.students[0])).toBeNull();
    expect(students[0].detail!(d.students[1])).toContain('stats.leftOn');
    expect(students[0].detail!(d.students[2])).toBeNull();
    expect(detail.classStudentColumns({ ...d, partnered: false }).map((c) => c.key)).not.toContain(
      'role',
    );
    expect(show(detail.covererColumns(d), d.coverers[0]).map((c) => c[0])).toEqual([
      'Ana Gil',
      1,
      0,
      1,
    ]);
  });
});
