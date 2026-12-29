import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { classStatsDetail, studentStats } from '../../../../testing/fixtures';
import { StatsDetailService } from './stats-detail.service';
import { StatsService } from './stats.service';

describe('StatsDetailService', () => {
  let detail: StatsDetailService;
  let stats: StatsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    TestBed.inject(LanguageService).current.set('en');
    detail = TestBed.inject(StatsDetailService);
    stats = TestBed.inject(StatsService);
  });

  it('has a column of visitors only when a date had some, and leaves them out of who came', () => {
    const d = classStatsDetail();
    const labels = () => detail.sessionColumns(d).map((c) => c.key);
    expect(labels()).not.toContain('visitors');
    d.sessions[0] = { ...d.sessions[0], coming: 6, visitors: 2 };
    expect(labels()).toContain('visitors');
    const row = Object.fromEntries(
      detail.sessionColumns(d).map((c) => [c.key, c.value(d.sessions[0])]),
    );
    expect(row).toMatchObject({ coming: 3, spots: 1, visitors: 2 });
  });

  it("builds the columns of a student's statistics", () => {
    const st = studentStats();
    const classes = detail.studentClassColumns(st);
    expect(classes.map((c) => c.value(st.classes[0]))).toEqual([
      'Tue 19:00 · Lindy Hop Beginners',
      0.6667,
      'roles.follower',
      6,
      2,
      1,
    ]);
    expect(classes[2].value(st.classes[1])).toBeNull();
    expect(classes[0].link!(st.classes[0])).toEqual({
      path: ['/manager/stats/classes', 10],
      query: { term: 7 },
    });
    expect(classes[0].detail!(st.classes[0])).toBeNull();
    const all = detail.studentClassColumns({ ...st, term: null });
    expect(all[0].detail!(st.classes[0])).toBe('Summer · Autumn 2026');
    expect(all[0].link!(st.classes[0])!.query).toBeUndefined();
    const spots = detail.studentSpotColumns();
    expect(spots.map((c) => (c.text ? c.text(st.spots[0]) : c.value(st.spots[0])))).toEqual([
      'Thu, Dec 3, 2026',
      'Thu 20:00 · Lindy Hop Beginners',
      'roles.leader',
    ]);
    expect(spots[0].link!(st.spots[0])!.path).toEqual(['/manager/sessions', 120]);
    expect(stats.weekPoints(st).map((p) => p.value)).toEqual([0.5, 1]);
  });
});
