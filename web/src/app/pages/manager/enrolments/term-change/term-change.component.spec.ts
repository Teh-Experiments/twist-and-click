import { TestBed } from '@angular/core/testing';
import { CouplesApiService } from '../../../../core/couples-api.service';
import { EngagementApiService } from '../../../../core/engagement-api.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { ClassWithCounts, TermChange } from '../../../../core/school.model';
import { TermChangeApiService } from '../../../../core/term-change-api.service';
import { classWithCounts, term, termPrices } from '../../../../../testing/fixtures';
import { partnerRequestToApprove } from '../../../../../testing/partners.fixtures';
import { renewing, termChange } from '../../../../../testing/term-change.fixtures';
import {
  clickButton,
  formDialogs,
  mockNotify,
  mockService,
  mockServices,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { SkippedDialogComponent } from '../skipped-dialog/skipped-dialog.component';
import { TermChangeComponent } from './term-change.component';

describe('TermChangeComponent', () => {
  const balanced = (total = 10) => ({ leader: total / 2, follower: total / 2, both: 0, total });
  const ana = renewing({ id: 1, name: 'Ana' });
  const ben = renewing({ id: 2, name: 'Ben', going_on: true });
  const cai = renewing({ id: 3, name: 'Cai', enrolled: true });

  async function render(
    changes: (TermChange | Error)[] = [termChange({ students: [ana, ben, cai] })],
    classes: ClassWithCounts[] = [classWithCounts({ counts: balanced() })],
    dialogs = formDialogs(),
  ) {
    const load = vi.fn();
    changes.forEach((c, i) => {
      const last = i === changes.length - 1;
      if (c instanceof Error) load.mockRejectedValueOnce(c);
      else if (last) load.mockResolvedValue(c);
      else load.mockResolvedValueOnce(c);
    });
    const api = mockService(TermChangeApiService, {
      load,
      mark: vi.fn().mockResolvedValue({}),
      enrol: vi.fn().mockResolvedValue({ students: 1, enrolments: 2, skipped: [] }),
    });
    const school = mockServices([SetupApiService, EnrolmentsApiService], {
      termOverview: { term: term(), classes },
      termPrices: vi.fn().mockResolvedValue(termPrices()),
      createTerm: vi.fn().mockResolvedValue(term()),
    });
    const winter = { id: 8, name: 'Winter' };
    const couples = mockService(CouplesApiService, {
      requests: { data: [partnerRequestToApprove({ term: winter }), partnerRequestToApprove()] },
    });
    const engagement = mockService(EngagementApiService, {
      remindToRenew: { sent: 1, skipped: 0 },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [TermChangeComponent],
      providers: [
        provideTestApp(),
        api.provider,
        school.provider,
        couples.provider,
        engagement.provider,
        notify.provider,
        dialogs.provider,
      ],
    });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-22T10:00:00Z'));
    const fixture = TestBed.createComponent(TermChangeComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const step = (n: number) => el.querySelector<HTMLElement>(`[data-testid=step-${n}]`)!;
    return {
      fixture,
      el,
      step,
      isDone: (n: number) => textOf(step(n)).includes('termChange.done'),
      api: api.mock,
      school: school.mock,
      engagement: engagement.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  it('shows where each step stands', async () => {
    const { el, step, isDone, school } = await render();
    expect(textOf(el)).toContain('termChange.fromTo');
    expect([1, 2, 3, 4].map(isDone)).toEqual([true, false, false, false]);
    expect(textOf(step(1))).toContain('Winter');
    expect(textOf(step(2))).toContain('termChange.who.remind.one');
    expect(textOf(step(3))).toContain('termChange.enrol.do.one');
    expect(textOf(step(4))).toContain('termChange.check.early');
    expect(textOf(step(4))).toContain('termChange.check.requests.one');
    expect(school.termOverview).toHaveBeenCalledWith(8);
  });

  it('creates the new term first, starting the day after', async () => {
    const without = termChange({ next: null, students: [ana] });
    const { fixture, el, step, school, api, dialogs } = await render(
      [without, termChange()],
      [],
      formDialogs({ name: 'Winter' }),
    );
    expect(textOf(el)).toContain('termChange.endsOn');
    expect(textOf(step(2))).toContain('termChange.who.remindNoTerm');
    expect(textOf(step(3))).toContain('termChange.needsTerm');
    expect(textOf(step(4))).toContain('termChange.needsTerm');
    clickButton(el, 'termChange.term.create');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({ value: { starts_on: '2027-01-01' } });
    expect(school.createTerm).toHaveBeenCalledWith({ name: 'Winter' });
    expect(api.load).toHaveBeenCalledTimes(2);
  });

  it('says so when the term is over', async () => {
    const autumn = term({ ends_on: '2026-12-10' });
    const { el } = await render([termChange({ term: autumn, next: null })]);
    expect(textOf(el)).toContain('termChange.endedOn');
  });

  it("opens the new term's prices", async () => {
    const { fixture, el, school, notify } = await render();
    clickButton(el, 'termChange.term.prices');
    await settle(fixture);
    expect(school.termPrices).toHaveBeenCalledWith(8);
    school.termPrices.mockRejectedValue(new Error('x'));
    clickButton(el, 'termChange.term.prices');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);
  });

  it('marks who goes on at once, and puts it back when it cannot be saved', async () => {
    const { fixture, el, step, isDone, api, notify } = await render();
    const press = async (id: number, value: boolean) => {
      el.querySelector<HTMLButtonElement>(`#answer-${id}-${value}`)!.click();
      await settle(fixture);
    };
    api.mark.mockRejectedValueOnce(new Error('x'));
    await press(1, true);
    expect(notify.error).toHaveBeenCalledTimes(1);
    expect(isDone(2)).toBe(false);
    await press(1, true);
    expect(api.mark).toHaveBeenLastCalledWith(7, 1, true);
    expect(isDone(2)).toBe(true);
    // Still open, to change it.
    expect(step(2).querySelector('button')!.getAttribute('aria-expanded')).toBe('true');
    expect(textOf(step(3))).toContain('termChange.enrol.do.other');
  });

  it('reminds those without an answer, when the school can send email', async () => {
    const { fixture, el, engagement, api } = await render(
      undefined,
      undefined,
      formDialogs({ note: '' }),
    );
    clickButton(el, 'termChange.who.remind.one');
    await settle(fixture);
    expect(engagement.remindToRenew).toHaveBeenCalledWith(8, [1], null);
    expect(api.load).toHaveBeenCalledTimes(2);
    TestBed.resetTestingModule();
    const off = await render([termChange({ mail_configured: false })]);
    expect(textOf(off.el)).toContain('termChange.who.remindNoMail');
  });

  it('enrols those going on, after naming the classes that would be too full', async () => {
    const full = classWithCounts({ counts: balanced(), capacity: 10 });
    const after = termChange({ students: [{ ...ben, enrolled: true }, cai] });
    const { fixture, el, step, isDone, api, notify } = await render(
      [termChange({ students: [ben, cai] }), after],
      [full],
    );
    expect(textOf(step(3).querySelector<HTMLElement>('[data-testid=too-many]')!)).toContain(
      'termChange.enrol.over',
    );
    clickButton(el, 'termChange.enrol.do.one');
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith(7);
    expect(notify.success).toHaveBeenCalledWith('termChange.enrol.enrolled.one', { n: 1 });
    expect(isDone(3)).toBe(true);
    expect(textOf(step(3))).toContain('termChange.enrol.summary.other');
  });

  it('shows who could not be enrolled, and why', async () => {
    const { fixture, el, api, notify, dialogs } = await render();
    const skipped = [{ name: 'Ben', class: 'Balboa Beginners', reason: 'Another class then.' }];
    api.enrol.mockResolvedValue({ students: 0, enrolments: 0, skipped });
    clickButton(el, 'termChange.enrol.do.one');
    await settle(fixture);
    expect(notify.success).not.toHaveBeenCalled();
    expect(dialogs.open).toHaveBeenCalledWith(SkippedDialogComponent, { skipped }, 'md');
  });

  it('says when enrolling or loading fails, and when the school has no term', async () => {
    const { fixture, el, api, notify } = await render();
    api.enrol.mockRejectedValue(new Error('x'));
    clickButton(el, 'termChange.enrol.do.one');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);
    TestBed.resetTestingModule();
    const failed = await render([new Error('x')]);
    expect(textOf(failed.el)).toContain('common.loadFailed');
    TestBed.resetTestingModule();
    const empty = await render([termChange({ term: null, next: null, students: [] })]);
    expect(textOf(empty.el)).toContain('enrolments.noTerms');
  });
});
