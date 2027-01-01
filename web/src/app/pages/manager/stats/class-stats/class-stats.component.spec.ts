import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { classStatsDetail, term } from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockNotify,
  provideTestApp,
  textOf,
} from '../../../../../testing/providers';
import { StatsExportService } from '../stats-export.service';
import { ClassStatsComponent } from './class-stats.component';

/** The text of each cell of a table row. */
function cells(row: Element): string[] {
  return [...row.querySelectorAll('td')].map((td) => td.textContent!.replace(/\s+/g, ' ').trim());
}

/** Lets the page catch up. Not `settle()`: the app is never stable while a request waits for its answer. */
async function settle(fixture: { detectChanges(): void }): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  }
}

const STATS = 'api/manager/stats/classes/10';
const isStats = (r: { url: string }) => r.url === STATS;

describe('ClassStatsComponent', () => {
  /** `detail`: what the API answers for the class, or the status it refuses with. */
  async function render(
    detail: Partial<ReturnType<typeof classStatsDetail>> | number = {},
    termParam?: string,
  ) {
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ClassStatsComponent],
      providers: [provideTestApp(), notify.provider],
    });
    const http = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(StatsExportService);
    const exports = {
      sessions: vi.spyOn(service, 'exportClassSessions').mockImplementation(() => {}),
      students: vi.spyOn(service, 'exportClassStudents').mockImplementation(() => {}),
      coverers: vi.spyOn(service, 'exportClassCoverers').mockImplementation(() => {}),
    };
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ClassStatsComponent);
    fixture.componentRef.setInput('id', '10');
    if (termParam) fixture.componentRef.setInput('term', termParam);
    fixture.detectChanges();
    await settle(fixture);
    /** Answers what the page is asking for, and says which term it asked about. */
    const answer = async () => {
      http
        .match('api/manager/terms')
        .forEach((r) => r.flush([term(), term({ id: 6, name: 'Summer' })]));
      const asked = http.expectOne(isStats);
      const termId = asked.request.params.get('term_id');
      if (typeof detail === 'number')
        asked.flush({ message: 'x' }, { status: detail, statusText: 'x' });
      else
        asked.flush(
          classStatsDetail({ term: { id: Number(termId ?? 7), name: 'Autumn 2026' }, ...detail }),
        );
      await settle(fixture);
      return termId;
    };
    const asked = await answer();
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      http,
      answer,
      asked,
      notify: notify.mock,
      exports,
      navigate,
    };
  }

  it('shows the class figures, each session, each student and who covered spots', async () => {
    const { el, asked } = await render();
    expect(asked).toBeNull();
    const text = textOf(el);
    expect(text).toContain('Lindy Hop Beginners');
    expect(text).toContain('75');
    expect(text).toContain('stats.cancelledCount');
    expect(text).toContain('stats.missing.follower');
    expect(text).toContain('stats.joinedOn');
    expect(text).toContain('stats.leftOn');
    expect(text).toContain('setup.accountInactive');
    const sessions = el.querySelectorAll('[data-testid="class-sessions"] tbody tr');
    expect(sessions.length).toBe(2);
    // Date · Came · Absences · Late · L / F · Spots taken
    expect(cells(sessions[0])).toEqual([
      'mar, 1 dic',
      '3 / 4',
      '1',
      '0',
      '2 / 1 +1stats.missing.follower',
      '1 / 2',
    ]);
    expect(cells(sessions[1]).slice(1, 4)).toEqual(['3 / 4', '1', '1']);
    expect(sessions[0].querySelector('a')!.getAttribute('href')).toBe('/manager/sessions/100');
    expect(el.querySelectorAll('[data-testid="class-students"] tbody tr').length).toBe(3);
    const student = el.querySelector('[data-testid="class-students"] tbody tr')!;
    expect(student.querySelector('a')!.getAttribute('href')).toBe(
      '/manager/students/20?tab=stats&term=7',
    );
    // # · Student · Spots taken · As leader · As follower
    expect(cells(el.querySelector('[data-testid="class-coverers"] tbody tr')!)).toEqual([
      '1',
      'Ana Gil',
      '1',
      '0',
      '1',
    ]);
    const back = el.querySelector<HTMLAnchorElement>('a[href^="/manager/stats"]')!;
    expect(back.getAttribute('href')).toBe('/manager/stats?term=7');
  });

  it('opens the term from the address and switches term', async () => {
    const { fixture, el, http, answer, asked, navigate } = await render({}, '7');
    expect(asked).toBe('7');
    choose(el, 'app-select', 'Summer');
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { term: 6 },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    fixture.componentRef.setInput('term', '6');
    await settle(fixture);
    // The term on screen stays, dimmed, until the other one comes.
    expect(textOf(el)).toContain('Lindy Hop Beginners');
    expect(el.querySelector('.opacity-60')).not.toBeNull();
    expect(await answer()).toBe('6');
    expect(el.querySelector('.opacity-60')).toBeNull();
    http.verify();
  });

  it('leaves out the balance and spots for classes not danced in pairs', async () => {
    const { el } = await render({
      partnered: false,
      sessions_cancelled: 0,
      coverers: [{ user_id: 1, name: 'Bea', taken: 2, leader: 1, follower: 1, deleted: false }],
    });
    const text = textOf(el);
    expect(text).not.toContain('stats.balanceShort');
    expect(text).not.toContain('stats.spotsOf');
    expect(text).not.toContain('stats.cancelledCount');
    expect(cells(el.querySelector('[data-testid="class-coverers"] tbody tr')!)).toEqual([
      '1',
      'Bea',
      '2',
      '1',
      '1',
    ]);
    expect(textOf(el)).not.toContain('stats.role');
  });

  it('covers a leader spot, and a class with nothing held yet', async () => {
    const { el } = await render({
      totals: { ...classStatsDetail().totals, sessions: 0, unbalanced: 0, attendance: null },
      sessions: [],
      students: [],
      coverers: [{ user_id: 1, name: 'Bea', taken: 1, leader: 1, follower: 0, deleted: false }],
    });
    const text = textOf(el);
    expect(text).toContain('stats.none');
    expect(text).not.toContain('stats.classStudents');
    expect(text).not.toContain('stats.unbalanced');
    expect(textOf(el.querySelector('[data-testid="class-coverers"]')!)).toContain('Bea');
  });

  it('downloads the sessions, the students and who covered spots', async () => {
    const { el, exports } = await render();
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('button')].filter((b) =>
      b.textContent?.includes('stats.csv'),
    );
    buttons.forEach((b) => b.click());
    expect(exports.sessions).toHaveBeenCalled();
    expect(exports.students).toHaveBeenCalled();
    expect(exports.coverers).toHaveBeenCalled();
  });

  it('says that a deleted class is no longer here', async () => {
    const { el } = await render(404);
    expect(textOf(el)).toContain('common.notFound');
    expect(textOf(el)).not.toContain('common.tryAgain');
  });

  it('offers to try again when it could not be loaded', async () => {
    const { el, http, fixture } = await render(500);
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    http.expectOne('api/manager/terms');
    http.expectOne(isStats);
  });
});
