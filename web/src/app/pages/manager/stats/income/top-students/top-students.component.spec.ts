import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SessionService } from '../../../../../core/session.service';
import { StatsApiService } from '../../../../../core/stats-api.service';
import { GiveBadgeService } from '../../../../../shared/achievements/give-badge.service';
import { incomeStats, school, topStudents } from '../../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  StandIns,
  textOf,
} from '../../../../../../testing/providers';
import { TopStudentsComponent } from './top-students.component';

describe('TopStudentsComponent', () => {
  async function render(
    answer: StandIns<StatsApiService>['topStudents'] = topStudents(),
    { term, achievements = true }: { term?: string; achievements?: boolean } = {},
  ) {
    const api = mockService(StatsApiService, { topStudents: answer });
    const badge = mockService(GiveBadgeService, { give: true });
    TestBed.configureTestingModule({
      imports: [TopStudentsComponent],
      providers: [provideTestApp(), api.provider, badge.provider, mockNotify().provider],
    });
    TestBed.inject(SessionService).school.set(school({ achievements }));
    const fixture = TestBed.createComponent(TopStudentsComponent);
    fixture.componentRef.setInput('year', 2027);
    fixture.componentRef.setInput('terms', incomeStats().terms);
    fixture.componentRef.setInput('term', term);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll<HTMLElement>('tbody tr')];
    return { fixture, el, rows, api: api.mock, badge: badge.mock };
  }

  it('ranks the students by what they should pay in the year, with their attendance', async () => {
    const { el, rows, api } = await render();
    expect(api.topStudents).toHaveBeenCalledWith({ year: 2027 });
    expect(rows().map((r) => r.querySelector('td')!.textContent!.trim())).toEqual(['1', '2', '3']);
    expect(textOf(rows()[0])).toMatch(/Ana.*95.*4.*900.*300.*1200/);
    expect(rows()[0].querySelector('a')!.getAttribute('href')).toBe(
      '/manager/students/1?tab=stats&term=all',
    );
    expect(textOf(el.querySelector('[data-testid=income-students-tied]')!)).toContain(
      'income.top.tied.other',
    );
  });

  it('points out who may be leaving, with the reason, and who left already', async () => {
    const { rows } = await render();
    expect(textOf(rows()[0])).not.toContain('income.top');
    expect(textOf(rows()[1])).toContain('income.top.drifting');
    expect(textOf(rows()[1])).toContain('drifting.reasons.missed_row');
    expect(textOf(rows()[2])).toContain('income.top.left');
    expect(textOf(rows()[2])).not.toContain('drifting.reasons');
  });

  it('gives a badge to a student, unless they left or the school has no achievements', async () => {
    const { rows, badge } = await render();
    clickButton(rows()[1], 'badges.manage.give');
    expect(badge.give).toHaveBeenCalledWith(2, 'Bea');
    expect(rows()[2].querySelector('button')!.disabled).toBe(true);

    TestBed.resetTestingModule();
    const off = await render(topStudents(), { achievements: false });
    expect(textOf(off.el)).not.toContain('badges.manage.give');
  });

  it('lists the term in the address, and keeps the one picked there', async () => {
    const { el, rows, api } = await render(topStudents(), { term: '1' });
    expect(api.topStudents).toHaveBeenCalledWith({ term_id: 1 });
    expect(rows()[0].querySelector('a')!.getAttribute('href')).toContain('term=1');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    choose(el, '#top-period', 'Q2 2027');
    expect(navigate.mock.lastCall![1]!.queryParams).toEqual({ top: 2 });
    choose(el, '#top-period', 'income.top.allYear');
    expect(navigate.mock.lastCall![1]!.queryParams).toEqual({ top: null });
  });

  it('shows one amount when all is confirmed, and says when there is none', async () => {
    const [ana] = topStudents().data;
    const { el } = await render(topStudents({ data: [{ ...ana, projected: 0 }], tied: 0 }));
    expect(textOf(el)).not.toContain('income.projected');
    expect(el.querySelector('[data-testid=income-students-tied]')).toBeNull();

    TestBed.resetTestingModule();
    const none = await render(topStudents({ data: [], tied: 0 }), { term: '99' });
    // A term of another year in the address: the year's.
    expect(none.api.topStudents).toHaveBeenCalledWith({ year: 2027 });
    expect(textOf(none.el)).toContain('income.top.none');
  });

  it('offers to try again when the list cannot load', async () => {
    const { el, api, fixture } = await render(vi.fn().mockRejectedValue(new Error('down')));
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(api.topStudents).toHaveBeenCalledTimes(2);
  });
});
