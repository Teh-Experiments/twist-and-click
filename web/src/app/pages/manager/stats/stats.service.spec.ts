import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { classSummary, termStats } from '../../../../testing/fixtures';
import { StatsColumn } from '../../../shared/stats-table/stats-table.model';
import { StatsService } from './stats.service';

describe('StatsService', () => {
  let service: StatsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    TestBed.inject(LanguageService).current.set('en');
    service = TestBed.inject(StatsService);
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

  it("builds the columns of the page's three tables", () => {
    const st = termStats();
    /** Each cell of a row as the table shows it. */
    const show = <T>(columns: StatsColumn<T>[], row: T) =>
      columns.map((c) => (c.text ? c.text(row) : c.value(row)));
    expect(show(service.classColumns(7), st.classes[0])).toEqual([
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
    expect(show(service.classColumns(7), st.classes[1])[5]).toBe('—');
    expect(service.classColumns(7)[5].value(st.classes[0])).toBe(-0.5);
    expect(service.classColumns(7)[5].value(st.classes[1])).toBeNull();
    expect(service.studentColumns(7)[0].link!(st.students[0])).toEqual({
      path: ['/manager/students', 20],
      query: { tab: 'stats', term: 7 },
    });
    // Nowhere, once their data was deleted.
    expect(service.studentColumns(7)[0].link!({ ...st.students[0], deleted: true })).toBeNull();
    expect(show(service.studentColumns(7), st.students[0])).toEqual([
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
    expect(show(service.enrolmentColumns(st), st.enrolments.rows[0])).toEqual([
      'Tue 19:00 · Lindy Hop Beginners',
      0,
      10,
      5,
      4,
      1,
    ]);
    expect(show(service.enrolmentColumns(st), st.enrolments.rows[1]).slice(3)).toEqual([
      null,
      null,
      null,
    ]);
    const noBoth = termStats();
    noBoth.enrolments.rows[0].roles!.both = 0;
    expect(service.enrolmentColumns(noBoth)).toHaveLength(5);
    const solo = termStats();
    solo.enrolments.rows = [solo.enrolments.rows[1]];
    expect(service.enrolmentColumns(solo)).toHaveLength(3);
  });
});
