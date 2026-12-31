import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../../core/language.service';
import { studentStats } from '../../../../../../testing/fixtures';
import { StudentStatsService } from './student-stats.service';

describe('StudentStatsService', () => {
  let service: StudentStatsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    TestBed.inject(LanguageService).current.set('en');
    service = TestBed.inject(StudentStatsService);
  });

  it('shows their classes and the open spots they covered', () => {
    const st = studentStats();
    const classes = service.classColumns(st);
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
    const all = service.classColumns({ ...st, term: null });
    expect(all[0].detail!(st.classes[0])).toBe('Summer · Autumn 2026');
    expect(all[0].link!(st.classes[0])!.query).toBeUndefined();
    const spots = service.spotColumns();
    expect(spots.map((c) => (c.text ? c.text(st.spots[0]) : c.value(st.spots[0])))).toEqual([
      'Thu, Dec 3, 2026',
      'Thu 20:00 · Lindy Hop Beginners',
      'roles.leader',
    ]);
    expect(spots[0].link!(st.spots[0])!.path).toEqual(['/manager/sessions', 120]);
  });
});
