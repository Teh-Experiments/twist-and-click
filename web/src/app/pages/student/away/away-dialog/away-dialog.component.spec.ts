import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../../core/student-api.service';
import { addDays, toIsoDate } from '../../../../shared/dates.utils';
import { inHours, studentSession } from '../../../../../testing/fixtures';
import {
  fill,
  findButton,
  mockNotify,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { AwayDialogComponent } from './away-dialog.component';

describe('AwayDialogComponent', () => {
  const today = toIsoDate(new Date());
  const first = studentSession({ id: 1, partner: { name: 'Ana', coming: true } });
  const late = studentSession({ id: 2, deadline: inHours(-1) });

  async function render(sessions: unknown[] = [first, late], absence_limit: unknown = null) {
    const api = mockService(StudentApiService, {
      sessions: vi.fn().mockResolvedValue({ data: sessions, absence_limit }),
      reportAbsences: vi.fn().mockResolvedValue({ data: [], late: 0 }),
    });
    const notify = mockNotify();
    const dialog = provideDialog({});
    TestBed.configureTestingModule({
      imports: [AwayDialogComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(AwayDialogComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const days = async (from: string, until: string) => {
      fill(el, '#away-from', from);
      fill(el, '#away-until', until);
      await settle(fixture);
    };
    return { fixture, el, days, api: api.mock, notify: notify.mock, ref: dialog.ref };
  }

  const boxes = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('[role="checkbox"]')];

  it('lists the classes between two days and tells the school about those ticked', async () => {
    const { fixture, el, days, api, notify, ref } = await render();
    expect(api.sessions).not.toHaveBeenCalled();
    await days(today, addDays(today, 7));
    expect(api.sessions).toHaveBeenCalledWith(today, addDays(today, 7));
    expect(boxes(el).map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'true']);
    const text = textOf(el);
    expect(text).toContain('away.inTime');
    expect(text).toContain('away.lateHelp');
    expect(text).toContain('away.partners');
    expect(text).not.toContain('away.pause');

    boxes(el)[1].click();
    await settle(fixture);
    expect(textOf(el)).not.toContain('away.lateHelp');
    submit(el);
    await settle(fixture);
    expect(api.reportAbsences).toHaveBeenCalledWith([1]);
    expect(notify.success).toHaveBeenCalledWith('away.sent.one', { n: 1 });
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('keeps what they unticked when the days change', async () => {
    const { fixture, el, days } = await render();
    await days(today, addDays(today, 7));
    boxes(el)[0].click();
    await settle(fixture);
    await days(today, addDays(today, 14));
    expect(boxes(el).map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'true']);
    boxes(el)[0].click();
    await settle(fixture);
    await days(today, addDays(today, 7));
    expect(boxes(el).map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'true']);
  });

  it('says when one turned out to be late, its deadline having passed meanwhile', async () => {
    const { fixture, el, days, api, notify } = await render([first]);
    await days(today, addDays(today, 7));
    expect(textOf(el)).not.toContain('away.lateHelp');
    api.reportAbsences.mockResolvedValue({ data: [], late: 1 });
    submit(el);
    await settle(fixture);
    expect(notify.success).toHaveBeenCalledWith('away.turnedLate');
  });

  it('cannot be sent with nothing ticked', async () => {
    const { fixture, el, days } = await render([first]);
    await days(today, today);
    boxes(el)[0].click();
    await settle(fixture);
    expect(findButton(el, 'absences.confirm').hasAttribute('disabled')).toBe(true);
    boxes(el)[0].click();
    await settle(fixture);
    expect(findButton(el, 'away.submit.one').hasAttribute('disabled')).toBe(false);
  });

  it('asks for days that make sense', async () => {
    const { fixture, el, days, api } = await render();
    await days(addDays(today, 5), addDays(today, 2));
    submit(el);
    await settle(fixture);
    expect(textOf(el)).toContain('away.order');
    await days(today, addDays(today, 90));
    expect(textOf(el)).toContain('away.tooLong');
    expect(api.sessions).not.toHaveBeenCalled();
    expect(api.reportAbsences).not.toHaveBeenCalled();
  });

  it('says why some classes cannot be told about here', async () => {
    const { el, days } = await render([
      studentSession({ id: 3, absence: { id: 9, late: false } }),
      studentSession({ id: 4, my_spot: { id: 5, role: 'leader' } }),
      studentSession({ id: 5, can_report: false, limit_reached: true }),
    ]);
    await days(today, addDays(today, 30));
    const text = textOf(el);
    for (const key of ['away.told', 'away.spot', 'absences.limitShort', 'away.limit', 'away.pause'])
      expect(text).toContain(key);
    expect(boxes(el).every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  });

  it("stops at the school's limit of absences", async () => {
    const { fixture, el, days } = await render([first, late], { max: 3, used: { 7: 2 } });
    await days(today, addDays(today, 7));
    expect(boxes(el).map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    expect(textOf(el)).toContain('away.limit');
    boxes(el)[1].click();
    await settle(fixture);
    expect(textOf(el)).toContain('away.over');
    expect(findButton(el, 'away.submit.other').hasAttribute('disabled')).toBe(true);
  });

  it('says that they are on a pause, not that there are no classes', async () => {
    const { el, days } = await render([studentSession({ id: 3, paused: true })]);
    await days(today, today);
    expect(textOf(el)).toContain('away.onPause');
    expect(textOf(el)).not.toContain('away.none');
  });

  it('says when there are no classes, and when they do not load or send', async () => {
    const { fixture, el, days, api, ref } = await render([]);
    await days(today, today);
    expect(textOf(el)).toContain('away.none');
    api.sessions.mockRejectedValueOnce(new Error('x'));
    await days(today, addDays(today, 1));
    expect(textOf(el)).toContain('common.loadFailed');
    expect(findButton(el, 'absences.confirm').hasAttribute('disabled')).toBe(true);
    api.sessions.mockResolvedValueOnce({ data: [first] });
    api.reportAbsences.mockRejectedValueOnce(new Error('x'));
    await days(today, addDays(today, 2));
    submit(el);
    await settle(fixture);
    expect(el.querySelector('[role="alert"].text-destructive')).not.toBeNull();
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('looks at the classes again when they are refused', async () => {
    const { fixture, el, days, api } = await render();
    await days(today, addDays(today, 7));
    api.sessions.mockResolvedValue({ data: [first] });
    api.reportAbsences.mockRejectedValueOnce(new Error('x'));
    submit(el);
    await settle(fixture);
    expect(boxes(el)).toHaveLength(1);
    expect(el.querySelector('[role="alert"].text-destructive')).not.toBeNull();
    submit(el);
    await settle(fixture);
    expect(api.reportAbsences).toHaveBeenLastCalledWith([1]);
  });

  it('says that notices in time pay for a recovery used already', async () => {
    const { fixture, el, days } = await render([{ ...first, recovery_owed: true }, late]);
    await days(today, addDays(today, 7));
    expect(textOf(el)).toContain('away.owedHelp');
    boxes(el)[0].click();
    await settle(fixture);
    expect(textOf(el)).not.toContain('away.owedHelp');
  });
});
