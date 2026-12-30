import { DialogService } from '../../../shared/dialog.service';
import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../core/student-api.service';
import { addDays, toIsoDate } from '../../../shared/dates.utils';
import {
  absence,
  availableRecovery,
  inHours,
  recoverySummary,
  session,
} from '../../../../testing/fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  later,
} from '../../../../testing/providers';
import { StudentAbsencesComponent } from './student-absences.component';

describe('StudentAbsencesComponent', () => {
  const list = [
    absence({ id: 1, can_withdraw: true, session: session({ id: 200, ends_at: inHours(30) }) }),
    absence({ id: 2, session: session({ date: '2026-11-10', ends_at: inHours(-800) }) }),
    absence({
      id: 3,
      late: true,
      session: session({ date: '2026-11-03', ends_at: inHours(-970) }),
    }),
    absence({ id: 4, session: session({ date: '2026-10-20', ends_at: inHours(-1300) }) }),
  ];

  async function render(
    absences = vi.fn().mockResolvedValue({ data: list, ...recoverySummary(), notice_hours: 6 }),
  ) {
    const api = mockService(StudentApiService, {
      absences,
      withdrawAbsence: {},
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentAbsencesComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(StudentAbsencesComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it('shows upcoming absences, then past ones by month', async () => {
    const { el } = await render();
    expect(textOf(el)).toMatch(
      /absences.upcoming.*absences.past.*noviembre de 2026.*octubre de 2026/,
    );
    expect(textOf(el)).toContain('absences.lateShort');
  });

  it('puts the recoveries beside the notices, and first on a phone', async () => {
    const { el } = await render();
    const split = el.querySelector<HTMLElement>('.page-split')!;
    const [side, main] = [...split.children] as HTMLElement[];
    expect(side.className).toContain('page-side');
    expect(side.querySelector('app-recoveries')).not.toBe(null);
    expect(textOf(side)).toContain('absences.recoveriesHelp');
    expect(main.className).toContain('page-main');
    expect(main.querySelectorAll('app-absence-list').length).toBeGreaterThan(0);
  });

  it('folds away months before the latest one', async () => {
    const { el } = await render();
    const older = el.querySelector<HTMLDetailsElement>('[data-testid=older-absences]')!;
    expect(older.open).toBe(false);
    expect(textOf(older)).toContain('absences.older');
    expect(textOf(older)).toContain('octubre de 2026');
    expect(textOf(older)).not.toContain('noviembre de 2026');
  });

  it('folds nothing when every past absence is in one month', async () => {
    const { el } = await render(
      vi.fn().mockResolvedValue({ data: list.slice(0, 3), ...recoverySummary(), notice_hours: 6 }),
    );
    expect(el.querySelector('[data-testid=older-absences]')).toBe(null);
  });

  it('withdraws an absence that is still open', async () => {
    const { fixture, el, api, notify } = await render();
    clickButton(el, 'absences.withdraw');
    await settle(fixture);
    expect(api.withdrawAbsence).toHaveBeenCalledWith(200);
    expect(notify.success).toHaveBeenCalledWith('absences.withdrawn');
    expect(api.absences).toHaveBeenCalledTimes(2);
  });

  it('takes a notice back once, however often it is pressed', async () => {
    const { fixture, el, api } = await render();
    const { promise, resolve } = later();
    api.withdrawAbsence.mockReturnValueOnce(promise);
    clickButton(el, 'absences.withdraw');
    fixture.detectChanges();
    clickButton(el, 'absences.withdraw');
    resolve({} as never);
    await settle(fixture);
    expect(api.withdrawAbsence).toHaveBeenCalledTimes(1);
  });

  it('reports a failed withdrawal and still reloads', async () => {
    const { fixture, el, api, notify } = await render();
    api.withdrawAbsence.mockRejectedValue(new Error('late'));
    clickButton(el, 'absences.withdraw');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(api.absences).toHaveBeenCalledTimes(2);
  });

  it('shows the recoveries left and those used, without letting the student change them', async () => {
    const { el } = await render();
    expect(textOf(el)).toContain('recoveries.tally');
    expect(el.querySelector('.display-num')!.textContent).toBe('2');
    expect(el.querySelector('[data-testid="recoveries-used"]')).not.toBeNull();
    expect(textOf(el)).not.toContain('recoveries.undo');
    expect(textOf(el)).not.toContain('recoveries.markUsed');
  });

  it('shows the expiry rule and warns the student when one is about to expire', async () => {
    const { el } = await render(
      vi.fn().mockResolvedValue({
        data: list,
        ...recoverySummary({
          recovery_days: 14,
          available_recoveries: [
            availableRecovery({
              expires_on: addDays(toIsoDate(new Date()), 1),
              expires_soon: true,
            }),
          ],
        }),
      }),
    );
    expect(textOf(el)).toContain('recoveries.rule');
    expect(textOf(el.querySelector('[data-testid="recoveries-soon"]')!)).toContain(
      'recoveries.soonStudent',
    );
  });

  it("shows the school's absence limit, highlighted once reached", async () => {
    const limit = { max: 3, used: 1, term_id: 7, term: 'Winter' };
    const { el } = await render(
      vi.fn().mockResolvedValue({ data: list, ...recoverySummary(), absence_limit: limit }),
    );
    const box = el.querySelector('[data-testid="absence-limit"]')!;
    expect(box.textContent).toContain('absences.limitUsed');
    expect(box.classList).not.toContain('bg-peach');
    TestBed.resetTestingModule();
    const full = await render(
      vi.fn().mockResolvedValue({
        data: list,
        ...recoverySummary(),
        absence_limit: { ...limit, used: 3 },
      }),
    );
    const reached = full.el.querySelector('[data-testid="absence-limit"]')!;
    expect(reached.textContent).toContain('absences.limitReachedTerm');
    expect(reached.classList).toContain('bg-peach');
  });

  it('says when there are no absences', async () => {
    const { el } = await render(
      vi
        .fn()
        .mockResolvedValue({ data: [], ...recoverySummary({ recoveries: 0, recovery_uses: [] }) }),
    );
    expect(textOf(el)).toContain('absences.none');
  });

  it('reports a failed load', async () => {
    const { el } = await render(vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('common.loadFailed');
  });

  it("loads again after saying they'll be away", async () => {
    const { fixture, el, api } = await render();
    const open = vi
      .spyOn(TestBed.inject(DialogService), 'open')
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue(true);
    const button = el.querySelector<HTMLElement>('[data-testid="away"]')!;
    api.absences.mockClear();
    button.click();
    await settle(fixture);
    expect(api.absences).not.toHaveBeenCalled();
    button.click();
    await settle(fixture);
    expect(open).toHaveBeenCalledTimes(2);
    expect(api.absences).toHaveBeenCalled();
  });
});
