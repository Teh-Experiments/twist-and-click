import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { CouplesApiService } from '../../../core/couples-api.service';
import { SetupApiService } from '../../../core/setup-api.service';
import { StudentsApiService } from '../../../core/students-api.service';
import { EnrolmentsApiService } from '../../../core/enrolments-api.service';
import { WaitlistApiService } from '../../../core/waitlist-api.service';
import { addDays, toIsoDate } from '../../../shared/dates.utils';
import {
  classWithCounts,
  enrolment,
  student,
  term,
  studentList,
} from '../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  mockServices,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../testing/providers';
import { classWaitlist } from '../../../../testing/waitlist.fixtures';
import { partnerRequestToApprove } from '../../../../testing/partners.fixtures';
import { EnrolmentsComponent } from './enrolments.component';

describe('EnrolmentsComponent', () => {
  const today = toIsoDate(new Date());
  const current = term({
    id: 7,
    name: 'Now',
    starts_on: addDays(today, -5),
    ends_on: addDays(today, 60),
    current: true,
  });
  const previous = term({
    id: 6,
    name: 'Before',
    starts_on: addDays(today, -120),
    ends_on: addDays(today, -6),
  });
  const balanced = classWithCounts({
    id: 11,
    weekday: 4,
    counts: { leader: 5, follower: 5, both: 0, total: 10 },
  });

  async function render(
    over: Record<string, unknown> = {},
    dialogs = mockDialogs(),
    link: { inTerm?: string; openClass?: string } = {},
  ) {
    const api = mockServices([SetupApiService, StudentsApiService, EnrolmentsApiService], {
      terms: [current, previous],
      list: studentList([student()]),
      termOverview: vi
        .fn()
        .mockResolvedValue({ term: current, classes: [classWithCounts(), balanced] }),
      roster: { data: [enrolment()] },
      ...over,
    });
    const couples = mockService(CouplesApiService, {
      requests: { data: [partnerRequestToApprove()] },
      approve: UNUSED,
    });
    const waitlist = mockService(WaitlistApiService, { list: classWaitlist(), remove: UNUSED });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [EnrolmentsComponent],
      providers: [
        provideTestApp(),
        api.provider,
        couples.provider,
        waitlist.provider,
        notify.provider,
        dialogs.provider,
      ],
    });
    const fixture = TestBed.createComponent(EnrolmentsComponent);
    for (const [key, value] of Object.entries(link)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      waitlist: waitlist.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  it('opens the current term with its classes by weekday', async () => {
    const { el, api } = await render();
    expect(api.termOverview).toHaveBeenCalledWith(7);
    expect(textOf(el)).toContain('19:00–20:00');
    expect(textOf(el)).toContain('(1)');
  });

  it('sets the students against the room capacity, when the room has one', async () => {
    const withCapacity = (id: number, total: number) =>
      classWithCounts({
        id,
        capacity: 10,
        counts: { leader: total, follower: 0, both: 0, total },
      });
    const { el } = await render({
      termOverview: vi.fn().mockResolvedValue({
        term: current,
        classes: [withCapacity(1, 8), withCapacity(2, 10), withCapacity(3, 12), balanced],
      }),
    });
    const chips = [...el.querySelectorAll('[data-testid=capacity]')];
    expect(chips.map((c) => c.textContent?.trim())).toEqual([
      'enrolments.places.other',
      'enrolments.full',
      'enrolments.overCapacity',
    ]);
    expect(chips.map((c) => c.classList.contains('bg-peach'))).toEqual([false, true, true]);
    expect(textOf(el)).toContain('enrolments.total');
  });

  it('shows only unbalanced classes when asked', async () => {
    const { fixture, el } = await render();
    const rows = () => el.querySelectorAll('button[aria-expanded]:not([role=combobox])').length;
    expect(rows()).toBe(2);
    el.querySelector<HTMLElement>('hlm-switch button, hlm-switch [role="switch"]')!.click();
    await settle(fixture);
    expect(rows()).toBe(1);
  });

  it('says which classes have students without a role, not that they are balanced', async () => {
    const classes = [
      { ...balanced, counts: { leader: 5, follower: 5, both: 0, total: 11 } },
      balanced,
    ];
    const { el } = await render({
      termOverview: vi.fn().mockResolvedValue({ term: current, classes }),
    });
    expect(
      [...el.querySelectorAll('[data-testid=without-role]')].map((c) => c.textContent),
    ).toEqual(['dashboard.withoutRole.one']);
    expect(textOf(el).split('dashboard.balanced')).toHaveLength(2);
    expect(textOf(el)).toContain('(1)');
  });

  it('shows only the classes someone waits for when asked, with their list', async () => {
    const { fixture, el, api } = await render(
      {
        termOverview: vi.fn().mockResolvedValue({
          term: current,
          classes: [classWithCounts(), { ...balanced, waiting: 1 }],
        }),
      },
      mockDialogs(true),
    );
    expect(el.querySelectorAll('[data-testid=waiting]')).toHaveLength(1);
    el.querySelector<HTMLElement>('[data-testid=only-waited] [role="switch"]')!.click();
    await settle(fixture);
    const rows = el.querySelectorAll<HTMLElement>('button[aria-expanded]:not([role=combobox])');
    expect(rows).toHaveLength(1);
    rows[0].click();
    await settle(fixture);
    el.querySelector<HTMLElement>('button[aria-label="waitlist.remove"]')!.click();
    await settle(fixture);
    expect(api.termOverview).toHaveBeenCalledTimes(2);
  });

  it('says so when the last one on a waiting list is off it', async () => {
    const waited = { ...balanced, waiting: 1 };
    const { fixture, el } = await render({
      termOverview: vi
        .fn()
        .mockResolvedValueOnce({ term: current, classes: [waited] })
        .mockResolvedValue({ term: current, classes: [balanced] }),
    });
    el.querySelector<HTMLElement>('[data-testid=only-waited] [role="switch"]')!.click();
    await settle(fixture);
    clickButton(el, 'partners.approve');
    await settle(fixture);
    expect(textOf(el)).toContain('waitlist.empty');
  });

  it('opens at the term and the class a link names', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const { el, api } = await render({}, mockDialogs(), { inTerm: '6', openClass: '11' });
    expect(api.termOverview).toHaveBeenCalledWith(6);
    expect(el.querySelector('#class-11 button')!.getAttribute('aria-expanded')).toBe('true');
    // Nobody waits for a term that is over.
    expect(el.querySelector('app-class-waitlist')).toBeNull();
    expect(scroll).toHaveBeenCalled();
    window.dispatchEvent(new Event('wheel'));
  });

  it('finds the classes with a place for a role, and goes back to the weekdays', async () => {
    const { fixture, el } = await render();
    const headings = () =>
      [...el.querySelectorAll('[data-testid^="group-"]')].map((h) => h.getAttribute('data-testid'));
    const byDay = headings();
    expect(byDay.every((id) => id!.startsWith('group-day-'))).toBe(true);
    choose(el, '#finder-role', 'roles.leader');
    await settle(fixture);
    expect(headings()).toEqual(['group-needed', 'group-uneven']);
    expect(el.querySelector('hlm-switch')).toBeNull();
    clickButton(el, 'enrolments.finder.clear');
    await settle(fixture);
    expect(headings()).toEqual(byDay);
  });

  it("opens a class's roster and keeps it loaded", async () => {
    const { fixture, el, api } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const row = el.querySelector<HTMLButtonElement>('button[aria-expanded]:not([role=combobox])')!;
    row.click();
    await settle(fixture);
    expect(row.getAttribute('aria-expanded')).toBe('true');
    expect(api.roster).toHaveBeenCalledWith(10, 7);
    expect(textOf(el)).toContain('Eva Ruiz');
    // In the address, so coming back from a student finds it open.
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({ queryParams: { openClass: 10 } }),
    );
    row.click();
    await settle(fixture);
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({ queryParams: { openClass: null } }),
    );
  });

  it('switches term', async () => {
    const { fixture, el, api } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    choose(el, 'app-select', 'Before');
    await settle(fixture);
    expect(api.termOverview).toHaveBeenLastCalledWith(6);
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({ queryParams: { inTerm: 6, openClass: null } }),
    );
  });

  it('copies enrolments from another term', async () => {
    const dialogs = mockDialogs({ created: 3, skipped: [] });
    const { fixture, el, api, notify } = await render({}, dialogs);
    clickButton(el, 'enrolments.renew');
    await settle(fixture);
    expect(dialogs.mock.open.mock.calls[0][1]).toMatchObject({
      target: { id: 7 },
      others: [{ id: 6 }],
    });
    expect(notify.success).toHaveBeenCalledWith('enrolments.renewed.other', { n: 3 });
    expect(api.termOverview).toHaveBeenCalledTimes(2);
  });

  it('says who could not be copied, and why', async () => {
    const skipped = [{ name: 'Ana', class: 'Balboa Beginners', reason: 'Another class then.' }];
    const dialogs = mockDialogs({ created: 0, skipped });
    const { fixture, notify, api } = await render({}, dialogs);
    await fixture.componentInstance.renew();
    expect(notify.success).not.toHaveBeenCalled();
    expect(dialogs.mock.open.mock.calls[1][1]).toEqual({ skipped });
    expect(api.termOverview).toHaveBeenCalledTimes(2);
  });

  it('does nothing when copying is cancelled', async () => {
    const { fixture, api } = await render({}, mockDialogs());
    await fixture.componentInstance.renew();
    expect(api.termOverview).toHaveBeenCalledTimes(1);
  });

  it('asks for a term first when there is none', async () => {
    const { el, api } = await render({ terms: vi.fn().mockResolvedValue([]) });
    expect(textOf(el)).toContain('enrolments.noTerms');
    expect(api.termOverview).not.toHaveBeenCalled();
  });

  it('does not say there are no terms when they could not be loaded, and tries again', async () => {
    const terms = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue([current]);
    const { el, fixture } = await render({ terms });
    expect(textOf(el)).not.toContain('enrolments.noTerms');
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('Lindy');
  });

  it('counts the couples of a class, and again after approving a request', async () => {
    const { fixture, el, api } = await render({
      termOverview: { term: current, classes: [classWithCounts({ couples: 2 }), balanced] },
    });
    expect(el.querySelectorAll('[data-testid=couples]')).toHaveLength(1);
    expect(textOf(el)).toContain('partners.couples.other');
    clickButton(el, 'partners.approve');
    await settle(fixture);
    expect(api.termOverview).toHaveBeenCalledTimes(2);
  });

  it('loads again only the class that changed, and the numbers once', async () => {
    const dialogs = mockDialogs(true);
    const { fixture, el, api, waitlist } = await render({}, dialogs);
    for (const row of el.querySelectorAll<HTMLButtonElement>('li > button[aria-expanded]'))
      row.click();
    await settle(fixture);
    const asked = () =>
      [api.termOverview, api.roster, waitlist.list].map((get) => get.mock.calls.length);
    expect(asked()).toEqual([1, 2, 2]);
    clickButton(el, 'waitlist.remove');
    await settle(fixture);
    expect(waitlist.remove).toHaveBeenCalledTimes(1);
    expect(asked()).toEqual([2, 3, 3]);
  });
});
