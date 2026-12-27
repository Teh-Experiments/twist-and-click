import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { StatsApiService } from '../../../../core/stats-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { incomeStats } from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { IncomeService } from './income.service';
import { IncomeStatsComponent } from './income-stats.component';

describe('IncomeStatsComponent', () => {
  async function render(over: Record<string, unknown> = {}, year?: string) {
    const api = mockService(StatsApiService, { income: incomeStats(), ...over });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [IncomeStatsComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    TestBed.inject(SchoolClockService).now.set(Date.parse('2027-02-10T12:00:00Z'));
    const fixture = TestBed.createComponent(IncomeStatsComponent);
    if (year) fixture.componentRef.setInput('year', year);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  afterEach(() => vi.unstubAllGlobals());

  it('shows the year, the month average, this month and the tables', async () => {
    const { el, api } = await render();
    expect(api.income).toHaveBeenCalledWith(undefined);
    expect(textOf(el.querySelector('[data-testid="income-year-total"]')!)).toContain('2100');
    expect(textOf(el.querySelector('[data-testid="income-this-month"]')!)).toContain('400');
    const text = textOf(el);
    expect(text).toContain('income.split');
    expect(text).toContain('350');
    expect(textOf(el.querySelector('[data-testid="income-classes"]')!)).toContain('Lindy Hop');
    // Disciplines that bring something in, most first; the chart is split by them.
    const disciplines = textOf(el.querySelector('[data-testid="income-disciplines"]')!);
    expect(disciplines).toMatch(/Lindy Hop.*Balboa/);
    expect(disciplines).not.toContain('Shag');
    expect(el.querySelectorAll('[data-testid="series-legend"]')).toHaveLength(2);
    expect(el.querySelectorAll('[data-testid="income-unpriced"]')).toHaveLength(1);
    expect(el.querySelectorAll('[data-testid="income-projected"]')).toHaveLength(1);
    // Confirmed and only expected apart, in the students' line too.
    const chart = textOf(el.querySelector('app-bar-chart')!);
    expect(chart).toContain('income.studentsConfirmed: 10income.studentsExpected: 10');
    expect(chart).toContain('income.studentsConfirmed: 0income.studentsExpected: 10');
    expect(el.querySelector('[data-testid="count-extra-legend"]')).not.toBeNull();
  });

  it('leaves out this month in another year, and the split when nothing is projected', async () => {
    const months = incomeStats().months.map((m) => ({
      ...m,
      month: m.month.replace('2027', '2026'),
      projected: 0,
      confirmed: m.students,
    }));
    const { el, api } = await render(
      {
        income: incomeStats({
          year: 2026,
          months,
          terms: [],
          totals: { enrolled: 1200, projected: 0, students: 12 },
        }),
      },
      '2026',
    );
    expect(api.income).toHaveBeenCalledWith(2026);
    expect(el.querySelector('[data-testid="income-this-month"]')).toBeNull();
    expect(textOf(el)).not.toContain('income.split');
    expect(textOf(el)).not.toContain('income.projected');
    expect(textOf(el)).not.toContain('income.studentsConfirmed');
  });

  it('keeps the picked year in the address', async () => {
    const { el } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    choose(el, '#income-year', '2026');
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { year: 2026 } }),
    );
  });

  it('has one list for terms and quarters when they are the same, with the download', async () => {
    const { el } = await render();
    expect(el.querySelector('[data-testid="income-quarters"]')).toBeNull();
    const exp = vi.spyOn(TestBed.inject(IncomeService), 'export').mockImplementation(() => {});
    clickButton(el.querySelector('[data-testid="income-terms"]')!, 'stats.csv');
    expect(exp).toHaveBeenCalled();
  });

  it('keeps the quarters in their own list when a term is in two of them', async () => {
    const [term] = incomeStats().terms;
    const long = {
      ...term,
      term: { ...term.term, name: 'Spring', starts_on: '2027-02-01', ends_on: '2027-05-31' },
    };
    const { el } = await render({ income: incomeStats({ terms: [long] }) });
    const terms = el.querySelector<HTMLElement>('[data-testid="income-terms"]')!;
    expect(textOf(terms)).toContain('Spring');
    expect(textOf(terms)).not.toContain('income.quarterTerm');
    expect(textOf(terms)).not.toContain('stats.csv');
    const exp = vi.spyOn(TestBed.inject(IncomeService), 'export').mockImplementation(() => {});
    clickButton(el.querySelector('[data-testid="income-quarters"]')!, 'stats.csv');
    expect(exp).toHaveBeenCalled();
  });

  it('offers to try again when the figures cannot load', async () => {
    const { el, api, fixture } = await render({
      income: vi.fn().mockRejectedValue(new Error('down')),
    });
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(api.income).toHaveBeenCalledTimes(2);
  });
});
