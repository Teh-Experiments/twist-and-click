import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SetupApiService } from '../../../../../core/setup-api.service';
import { StatsApiService } from '../../../../../core/stats-api.service';
import {
  classSummary,
  enrolment,
  student,
  studentStats,
  term,
} from '../../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockNotify,
  mockServices,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../../testing/providers';
import { StatsExportService } from '../../../stats/stats-export.service';
import { StudentStatsComponent } from './student-stats.component';

describe('StudentStatsComponent', () => {
  const eva = student({
    enrolments: [
      enrolment({ id: 41, class: classSummary({ weekday: 4 }) }),
      enrolment({
        id: 44,
        role: null,
        dance_class_id: 11,
        term: { id: 6, name: 'Summer', starts_on: '2026-06-01', ends_on: '2026-08-31' },
      }),
      enrolment({ id: 45, class: classSummary({ weekday: 1 }) }),
    ],
  });

  async function render(over: Record<string, unknown> = {}, termParam?: string, who = eva) {
    const api = mockServices([SetupApiService, StatsApiService], {
      terms: [term(), term({ id: 6, name: 'Summer' })],
      studentStats: vi.fn(async (_id: number, t?: number | 'all') =>
        t === 'all'
          ? studentStats({ term: null, absence_limit: null })
          : studentStats(t ? { term: { id: t, name: 'Summer' } } : {}),
      ),
      ...over,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentStatsComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const service = TestBed.inject(StatsExportService);
    const exports = {
      classes: vi.spyOn(service, 'exportStudentClasses').mockImplementation(() => {}),
      spots: vi.spyOn(service, 'exportStudentSpots').mockImplementation(() => {}),
    };
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(StudentStatsComponent);
    fixture.componentRef.setInput('student', who);
    fixture.componentRef.setInput('recoveries', 2);
    if (termParam) fixture.componentRef.setInput('term', termParam);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      exports,
      navigate,
    };
  }

  afterEach(() => vi.unstubAllGlobals());

  it('shows the figures, the limit, the classes and the spots of the current term', async () => {
    const { el, api, navigate } = await render();
    expect(api.studentStats).toHaveBeenCalledWith(20, undefined);
    expect(navigate).not.toHaveBeenCalled();
    const text = textOf(el);
    expect(text).toContain('70');
    expect(text).toContain('studentStats.recoveries');
    expect(text).toContain('studentStats.limitUsed');
    const classes = el.querySelectorAll('[data-testid="student-classes"] tbody tr');
    expect(classes.length).toBe(2);
    expect(classes[0].querySelector('a')!.getAttribute('href')).toBe(
      '/manager/stats/classes/10?term=7',
    );
    const spot = el.querySelector('[data-testid="student-spots"] tbody a')!;
    expect(spot.getAttribute('href')).toBe('/manager/sessions/120');
    expect(el.querySelector('app-line-chart')).not.toBeNull();
    // The terms and classes they have been in are on the History tab now.
    expect(el.querySelector('[data-testid="student-history"]')).toBeNull();
  });

  it('opens the term or all terms from the address, and keeps a new choice there', async () => {
    const { fixture, el, api, navigate } = await render({}, '6');
    expect(api.studentStats).toHaveBeenCalledWith(20, 6);
    choose(el, 'app-select', 'stats.allTerms');
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { tab: 'stats', term: 'all' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    fixture.componentRef.setInput('term', 'all');
    await settle(fixture);
    expect(api.studentStats).toHaveBeenLastCalledWith(20, 'all');
    // Across terms: no limit, and each class lists its terms.
    expect(el.querySelector('[data-testid="absence-limit"]')).toBeNull();
    expect(textOf(el)).toContain('Summer · Autumn 2026');
  });

  it('downloads the classes and the spots', async () => {
    const { el, exports } = await render();
    [...el.querySelectorAll<HTMLButtonElement>('button')]
      .filter((b) => b.textContent?.includes('stats.csv'))
      .forEach((b) => b.click());
    expect(exports.classes).toHaveBeenCalled();
    expect(exports.spots).toHaveBeenCalled();
  });

  it('copes with a student with no classes, spots or weeks yet', async () => {
    const { el } = await render(
      {
        studentStats: vi.fn().mockResolvedValue(
          studentStats({
            totals: {
              sessions: 0,
              absences: 0,
              in_time: 0,
              late: 0,
              attendance: null,
              spots_taken: 0,
            },
            classes: [],
            weeks: [],
            spots: [],
            absence_limit: { max: 2, used: 2, term_id: 7, term: 'Autumn' },
          }),
        ),
      },
      undefined,
      student(),
    );
    const text = textOf(el);
    expect(text).toContain('studentStats.noClasses');
    expect(text).toContain('studentStats.noSpots');
    expect(el.querySelector('app-line-chart')).toBeNull();
  });

  it('offers to try again when it could not be loaded', async () => {
    const { el, api, fixture } = await render({
      studentStats: vi.fn().mockRejectedValue(new Error('x')),
    });
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(api.studentStats).toHaveBeenCalledTimes(2);
  });
});
