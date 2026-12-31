import { TestBed } from '@angular/core/testing';
import { SetupApiService } from '../../../core/setup-api.service';
import { StatsApiService } from '../../../core/stats-api.service';
import { Router } from '@angular/router';
import { incomeStats, term, termStats } from '../../../../testing/fixtures';
import { StudentAttendance } from '../../../core/school.model';
import {
  choose,
  clickButton,
  mockNotify,
  mockServices,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { StatsComponent } from './stats.component';
import { StatsExportService } from './stats-export.service';

describe('StatsComponent', () => {
  async function render(over: Record<string, unknown> = {}) {
    const api = mockServices([SetupApiService, StatsApiService], {
      terms: [term(), term({ id: 6, name: 'Summer' })],
      stats: vi.fn(async (id?: number) =>
        termStats({ term: { id: id ?? 7, name: 'Autumn 2026' } }),
      ),
      ...over,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StatsComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const service = TestBed.inject(StatsExportService);
    const exports = {
      classes: vi.spyOn(service, 'exportClasses').mockImplementation(() => {}),
      students: vi.spyOn(service, 'exportStudents').mockImplementation(() => {}),
      enrolments: vi.spyOn(service, 'exportEnrolments').mockImplementation(() => {}),
    };
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const fixture = TestBed.createComponent(StatsComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      exports,
    };
  }

  afterEach(() => vi.unstubAllGlobals());

  const studentRow = (over: Partial<StudentAttendance>): StudentAttendance => ({
    ...termStats().students[0],
    ...over,
  });

  it('shows the figures of the current term', async () => {
    const { el, api } = await render();
    expect(api.stats).toHaveBeenCalledWith(undefined);
    const text = textOf(el);
    expect(text).toContain('90');
    expect(text).toContain('Lindy Hop');
    expect(text).toContain('Eva Ruiz');
    expect(text).toContain('5 / 5');
  });

  it('opens the income tab from the address and switches tabs', async () => {
    const { fixture, el } = await render({ income: incomeStats() });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    expect(el.querySelector('app-income-stats')).toBeNull();
    clickButton(el, 'stats.tabs.income');
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { view: 'income' } }),
    );
    fixture.componentRef.setInput('view', 'income');
    fixture.componentRef.setInput('year', '2026');
    await settle(fixture);
    expect(el.querySelector('app-income-stats')).not.toBeNull();
    // The term picker belongs to attendance.
    expect(el.querySelector('#stats-term')).toBeNull();
    navigate.mockClear();
    clickButton(el, 'stats.tabs.income');
    expect(navigate).not.toHaveBeenCalled();
    clickButton(el, 'stats.tabs.attendance');
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { view: null } }),
    );
  });

  it('asks for the attendance only on its tab', async () => {
    const { fixture, api } = await render({ income: incomeStats() });
    fixture.componentRef.setInput('view', 'income');
    fixture.componentRef.setInput('term', '6');
    await settle(fixture);
    expect(api.stats).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('view', undefined);
    await settle(fixture);
    expect(api.stats).toHaveBeenLastCalledWith(6);
  });

  it('switches term through the address, which says what to load', async () => {
    const { fixture, el, api } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    choose(el, 'app-select', 'Summer');
    // At once: leaving while it loads does not take the term to the next page.
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { term: 6 },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    fixture.componentRef.setInput('term', '6');
    await settle(fixture);
    expect(api.stats).toHaveBeenLastCalledWith(6);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('downloads each list', async () => {
    const { el, exports } = await render();
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('button')].filter((b) =>
      b.textContent?.includes('stats.csv'),
    );
    buttons.forEach((b) => b.click());
    expect(exports.classes).toHaveBeenCalled();
    expect(exports.students).toHaveBeenCalled();
    expect(exports.enrolments).toHaveBeenCalled();
  });

  it('links each class to its own statistics, keeping the term', async () => {
    const { el } = await render();
    const link = el.querySelector<HTMLAnchorElement>('a[href^="/manager/stats/classes/"]')!;
    expect(link.getAttribute('href')).toBe('/manager/stats/classes/10?term=7');
  });

  it('links each student to their statistics tab for this term', async () => {
    const { el } = await render();
    const student = el.querySelector('[data-testid="stats-students"] tbody a')!;
    expect(student.getAttribute('href')).toBe('/manager/students/20?tab=stats&term=7');
  });

  it('has one attendance table, by class, and counts enrolled students by role', async () => {
    const { el } = await render();
    expect(el.querySelector('[data-testid="stats-slots"]')).toBeNull();
    const enrolments = el.querySelector('[data-testid="stats-enrolments"]')!;
    expect(textOf(enrolments as HTMLElement)).toContain('stats.enrolledRole.leader');
    // The weekly chart shows the open spots taken as bars, with a legend.
    expect(textOf(el)).toContain('stats.spotsLegend');
  });

  it('shows the open spots each student took in the one student attendance table', async () => {
    const { el, exports } = await render({
      stats: vi.fn().mockResolvedValue(
        termStats({
          students: [
            studentRow({ user_id: 20, name: 'Ana Gil', absences: 3, spots_taken: 2 }),
            studentRow({
              user_id: 21,
              name: 'Bea Sanz',
              sessions: 0,
              absences: 0,
              in_time: 0,
              late: 0,
              spots_taken: 4,
              attendance: null,
            }),
          ],
        }),
      ),
    });
    const rows = [...el.querySelectorAll('[data-testid="stats-students"] tbody tr')].map((r) =>
      [...r.querySelectorAll('td')].map((td) => td.textContent!.trim()),
    );
    expect(rows.map((r) => r.slice(1, 8))).toEqual([
      ['Ana Gil', '70\u00a0%', '10', '3', '2', '1', '2'],
      ['Bea Sanz', '—', '0', '0', '0', '0', '4'],
    ]);
    expect(el.querySelector('[data-testid="spot-takers"]')).toBeNull();
    const section = el.querySelector('[data-testid="stats-students"]')!.closest('section')!;
    clickButton(section as HTMLElement, 'stats.csv');
    expect(exports.students).toHaveBeenCalled();
  });

  it('opens the term in the address', async () => {
    TestBed.resetTestingModule();
    const api = mockServices([SetupApiService, StatsApiService], {
      terms: [term()],
      stats: termStats(),
    });
    TestBed.configureTestingModule({
      imports: [StatsComponent],
      providers: [provideTestApp(), api.provider, mockNotify().provider],
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const fixture = TestBed.createComponent(StatsComponent);
    fixture.componentRef.setInput('term', '6');
    fixture.detectChanges();
    await settle(fixture);
    expect(api.mock.stats).toHaveBeenCalledWith(6);
  });

  it('says when no classes have been held yet', async () => {
    const { el } = await render({
      stats: vi.fn().mockResolvedValue(termStats({ sessions_held: 0, students: [], weeks: [] })),
    });
    expect(textOf(el)).toContain('stats.none');
  });

  it('offers to try again when it could not be loaded', async () => {
    const stats = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(termStats());
    const { el, fixture } = await render({ stats });
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('stats.byClass');
  });

  it('says there is nothing yet in a school with no term', async () => {
    const { el } = await render({ terms: [], stats: vi.fn().mockRejectedValue(new Error('404')) });
    expect(textOf(el)).toContain('stats.none');
    expect(textOf(el)).not.toContain('common.loadFailed');
  });
});
