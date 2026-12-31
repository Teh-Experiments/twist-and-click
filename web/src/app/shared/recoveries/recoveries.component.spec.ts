import { TestBed } from '@angular/core/testing';
import { RecoverySummary } from '../../core/school.model';
import { addDays, toIsoDate } from '../dates.utils';
import { availableRecovery, recoverySummary, recoveryUse } from '../../../testing/fixtures';
import {
  clickButton,
  findButton,
  formDialogs,
  mockNotify,
  provideTestApp,
  settle,
  textOf,
} from '../../../testing/providers';
import { RecoveriesComponent } from './recoveries.component';

describe('RecoveriesComponent', () => {
  const after = recoverySummary({ recoveries: 1, recoveries_used: 2 });
  const today = toIsoDate(new Date());

  async function render(
    summary: RecoverySummary,
    { manager = true, forStudent = false, answers = [] as unknown[] } = {},
  ) {
    const use = vi.fn().mockResolvedValue(after);
    const undo = vi.fn().mockResolvedValue(after);
    const notify = mockNotify();
    const dialogs = formDialogs(...answers);
    TestBed.configureTestingModule({
      imports: [RecoveriesComponent],
      providers: [provideTestApp(), notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(RecoveriesComponent);
    fixture.componentRef.setInput('summary', summary);
    fixture.componentRef.setInput('forStudent', forStudent);
    if (manager) {
      fixture.componentRef.setInput('use', use);
      fixture.componentRef.setInput('undo', undo);
    }
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      use,
      undo,
      changed,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  it('lets a manager mark one as used with a date and a note', async () => {
    const { fixture, el, use, changed, notify, dialogs } = await render(recoverySummary(), {
      answers: [{ used_on: '2026-12-12', note: '' }],
    });
    clickButton(el, 'recoveries.markUsed');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1].value.used_on).toBe(today);
    expect(use).toHaveBeenCalledWith({ used_on: '2026-12-12', note: null });
    expect(changed).toHaveBeenCalledWith(after);
    expect(notify.success).toHaveBeenCalledWith('recoveries.marked');
  });

  it('does nothing when the dialog is closed', async () => {
    const { fixture, el, use, changed } = await render(recoverySummary());
    clickButton(el, 'recoveries.markUsed');
    await settle(fixture);
    expect(use).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
  });

  it('cannot mark one when none is left', async () => {
    const { el } = await render(recoverySummary({ recoveries: 0 }));
    expect((findButton(el, 'recoveries.markUsed') as HTMLButtonElement).disabled).toBe(true);
  });

  it('undoes a use, and reports a failure', async () => {
    const { fixture, el, undo, changed, notify } = await render(
      recoverySummary({ recovery_uses: [recoveryUse({ note: 'Tuesday class' })] }),
    );
    expect(textOf(el)).toContain('Tuesday class');
    clickButton(el, 'recoveries.undo');
    await settle(fixture);
    expect(undo).toHaveBeenCalledWith(70);
    expect(changed).toHaveBeenCalledWith(after);
    expect(notify.success).toHaveBeenCalledWith('recoveries.undone');

    undo.mockRejectedValue(new Error('x'));
    changed.mockClear();
    clickButton(el, 'recoveries.undo');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
  });

  it('gives the year of a date that is not in this one', async () => {
    const year = Number(today.slice(0, 4));
    const uses = [`${year}-06-15`, `${year + 2}-06-15`].map((used_on, id) =>
      recoveryUse({ id, used_on }),
    );
    const { el } = await render(recoverySummary({ recovery_uses: uses }));
    const used = textOf(el.querySelector('[data-testid="recoveries-used"]')!);
    expect(used).toContain(`${year + 2}`);
    expect(used).not.toContain(`${year}`);
  });

  it('only shows them to a student, without buttons', async () => {
    const { el } = await render(recoverySummary({ recoveries_expired: 2 }), { manager: false });
    expect(el.querySelectorAll('button').length).toBe(0);
    expect(textOf(el)).toContain('recoveries.lost');
    // Without an expiry rule there is no list of available ones.
    expect(el.querySelector('[data-testid="recoveries-available"]')).toBeNull();
    expect(el.querySelector('[data-testid="recoveries-rule"]')).toBeNull();
  });

  it('counts the days a recovery lasts, one or more', async () => {
    const one = await render(recoverySummary({ recovery_days: 1 }));
    expect(textOf(one.el)).toContain('recoveries.rule.one');
    TestBed.resetTestingModule();
    const more = await render(recoverySummary({ recovery_days: 14 }));
    expect(textOf(more.el)).toContain('recoveries.rule.other');
  });

  it('lists the available ones with their last day when they expire', async () => {
    const { el } = await render(
      recoverySummary({
        recovery_days: 14,
        available_recoveries: [
          availableRecovery({ expires_on: addDays(today, 1), expires_soon: true }),
          availableRecovery({ absence_id: 61, expires_on: addDays(today, 9) }),
        ],
        recovery_uses: [],
      }),
    );
    expect(textOf(el)).toContain('recoveries.rule');
    const rows = el.querySelectorAll('[data-testid="recoveries-available"] li');
    expect(rows.length).toBe(2);
    expect(rows[0].querySelector('app-status')).not.toBeNull();
    expect(rows[1].querySelector('app-status')).toBeNull();
    expect(el.querySelector('[data-testid="recoveries-used"]')).toBeNull();
  });

  it('warns about recoveries that expire today, tomorrow or in two days', async () => {
    const soon = (expires_on: string) => availableRecovery({ expires_on, expires_soon: true });
    const warning = async (list: ReturnType<typeof soon>[], forStudent = false) => {
      TestBed.resetTestingModule();
      const { el } = await render(
        recoverySummary({ recovery_days: 7, available_recoveries: list }),
        { forStudent },
      );
      return textOf(el.querySelector('[data-testid="recoveries-soon"]')!);
    };
    expect(await warning([soon(today)])).toContain('recoveries.soon.one');
    expect(await warning([soon(today)])).toContain('recoveries.soonManager');
    expect(await warning([soon(addDays(today, 1)), soon(addDays(today, 1))], true)).toMatch(
      /recoveries.soon.other.*recoveries.soonStudent/,
    );
    // The school's day may already be the next one: the date is written out.
    expect(await warning([soon(addDays(today, 2))])).toContain('recoveries.soon.one');
  });

  it('explains the recoveries that a cancelled class took away', async () => {
    const none = await render(recoverySummary());
    expect(none.el.querySelector('[data-testid="recoveries-cancelled"]')).toBeNull();
    TestBed.resetTestingModule();
    const gone = { absence_id: 1, date: '2027-01-19', class: 'Lindy Hop Beginners' };
    const { el } = await render(
      recoverySummary({
        cancelled_recoveries: [
          { ...gone, holiday: 'Fair' },
          { ...gone, absence_id: 2, holiday: null },
        ],
      }),
    );
    const rows = el.querySelectorAll('[data-testid="recoveries-cancelled"] li');
    expect([...rows].map((r) => textOf(r as HTMLElement))).toEqual([
      expect.stringContaining('recoveries.cancelledHoliday'),
      expect.stringContaining('recoveries.cancelledClass'),
    ]);
  });
});
