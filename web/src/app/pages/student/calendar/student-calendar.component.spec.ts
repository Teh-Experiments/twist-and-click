import { TestBed } from '@angular/core/testing';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SessionService } from '../../../core/session.service';
import { StudentApiService } from '../../../core/student-api.service';
import { StudentSpotsService } from '../../../core/student-spots.service';
import { addDays, toIsoDate } from '../../../shared/dates.utils';
import {
  availableSpot,
  enrolment,
  holiday,
  inHours,
  studentSession,
  studentUser,
  absenceList,
} from '../../../../testing/fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../testing/providers';
import { SchoolEventsService } from '../../../core/school-events.service';
import { eventDate, schoolEvent } from '../../../../testing/events.fixtures';
import { myPartnerRequests, partnerRequest } from '../../../../testing/partners.fixtures';
import { StudentCalendarComponent } from './student-calendar.component';
import { AwayService } from '../away/away.service';

describe('StudentCalendarComponent', () => {
  const today = toIsoDate(new Date());
  const next = studentSession({ id: 1, date: addDays(today, 1), deadline: inHours(20) });
  const later = studentSession({ id: 2, date: addDays(today, 3), can_report: true });
  const reported = studentSession({
    id: 3,
    date: addDays(today, 5),
    can_report: false,
    can_withdraw: true,
    absence: { id: 9, late: false, noticed_at: inHours(-1) },
  });
  const covering = studentSession({
    id: 4,
    date: addDays(today, 6),
    my_spot: { id: 5, role: 'leader' },
  });
  const off = studentSession({
    id: 5,
    date: addDays(today, 8),
    status: 'cancelled',
    cancel_reason: 'manual',
  });

  const spots = {
    refresh: vi.fn().mockResolvedValue(undefined),
    available: vi.fn(() => [availableSpot(), availableSpot({ id: 102 })]),
  };

  async function render(over: Record<string, unknown> = {}, answers: unknown[] = []) {
    const api = mockService(StudentApiService, {
      sessions: vi.fn().mockResolvedValue({
        data: [next, later, reported, covering, off],
        holidays: [holiday({ starts_on: addDays(today, 10), ends_on: addDays(today, 10) })],
        timezone: 'Europe/Madrid',
        notice_hours: 4,
      }),
      classes: { data: [enrolment(), enrolment({ id: 41, role: null })] },
      absences: absenceList({ recoveries: 3 }),
      reportAbsence: UNUSED,
      withdrawAbsence: {},
      takeSpot: {},
      releaseMySpot: {},
      partnerRequests: myPartnerRequests({ received: [partnerRequest({ from: 'Ana' })] }),
      ...over,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentCalendarComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
        { provide: StudentSpotsService, useValue: spots },
      ],
    });
    TestBed.inject(SessionService).user.set(studentUser);
    const fixture = TestBed.createComponent(StudentCalendarComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('greets the student and shows the next class, open spots and the next weeks', async () => {
    const { el } = await render();
    const text = textOf(el);
    expect(text).toContain('student.welcome');
    expect(text).toContain('student.spotBanner');
    expect(text).toContain('absences.deadlineHint');
    expect(text).toContain('Christmas');
  });

  it('keeps the next class and the coming days in the main column, the rest beside them', async () => {
    const { el } = await render();
    const [main, side] = [...el.querySelectorAll<HTMLElement>('.page-weave > .page-weave-col')];

    expect(main.querySelector('app-stage')).not.toBe(null);
    expect(main.querySelector('ol')).not.toBe(null);
    for (const part of ['app-badge-strip', 'app-number-tile']) {
      expect(side.querySelector(part), part).not.toBe(null);
      expect(main.querySelector(part), part).toBe(null);
    }
  });

  it('puts what needs an answer first on a phone, then the coming days', async () => {
    const { el } = await render();
    // The two columns are one list there, in the order each item sets.
    const order = (selector: string) =>
      Number(/max-xl:order-(\d)/.exec(el.querySelector(selector)!.className)![1]);
    expect(
      [
        'app-stage',
        'app-partner-asks',
        'app-spot-banner',
        '[data-testid=agenda]',
        'app-next-events',
        'app-new-recaps',
        'app-badge-strip',
        'app-challenge-cards',
        '.page-weave-col > .grid-cols-2',
      ].map(order),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 7, 8]);
  });

  it('folds the coming days, and remembers it', async () => {
    const { el, fixture } = await render();
    const list = () => el.querySelector('[data-testid=agenda] ol');
    expect(list()).not.toBeNull();
    clickButton(el, 'student.nextDays');
    await settle(fixture);
    expect(list()).toBeNull();
    // Five classes, one of them cancelled.
    expect(fixture.componentInstance['classesAhead']()).toBe(4);
    TestBed.resetTestingModule();
    const again = await render();
    expect(again.el.querySelector('[data-testid=agenda] ol')).toBeNull();
    clickButton(again.el, 'student.nextDays');
    await settle(again.fixture);
    expect(again.el.querySelector('[data-testid=agenda] ol')).not.toBeNull();
  });

  it('shows the next events beside the classes and on their days in the agenda', async () => {
    const { el, fixture } = await render();
    const store = TestBed.inject(SchoolEventsService);
    store.events.set([
      schoolEvent({ name: 'Friday social', dates: [eventDate({ starts_on: addDays(today, 3) })] }),
      schoolEvent({
        id: 8,
        name: 'Lone party',
        dates: [eventDate({ id: 2, starts_on: addDays(today, 5) })],
      }),
    ]);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="next-events"]')).not.toBeNull();
    const agenda = [...el.querySelectorAll('[data-testid="agenda-event"]')].map((a) =>
      textOf(a as HTMLElement),
    );
    expect(agenda.join()).toContain('Friday social');
    // A day with only an event still has its row.
    expect(agenda.join()).toContain('Lone party');
  });

  it('opens My classes from its tile, which counts each class once, and a class from its date', async () => {
    const { el } = await render();
    const tile = el.querySelector<HTMLElement>('a[href="/student/classes"]')!;
    expect(textOf(tile)).toContain('1');
    expect(textOf(tile)).toContain('student.myClasses');
    expect(el.querySelector('ol a')!.getAttribute('href')).toBe('/student/classes/10?term=7');
  });

  it('reports an absence after asking, then refreshes', async () => {
    const { fixture, el, api, notify } = await render({}, [false, true]);
    clickButton(el, 'absences.cantAttend');
    await settle(fixture);
    expect(api.reportAbsence).not.toHaveBeenCalled();
    clickButton(el, 'absences.cantAttend');
    await settle(fixture);
    expect(api.reportAbsence).toHaveBeenCalledWith(1);
    expect(notify.success).toHaveBeenCalledWith('absences.reported');
    expect(spots.refresh).toHaveBeenCalled();
  });

  it('withdraws an absence', async () => {
    const { fixture, el, api } = await render();
    clickButton(el, 'absences.withdraw');
    await settle(fixture);
    expect(api.withdrawAbsence).toHaveBeenCalledWith(3);
  });

  it('takes the open spot from the banner and gives a spot back', async () => {
    const { fixture, el, api } = await render({}, [false, true, true]);
    clickButton(el, 'spots.take');
    await settle(fixture);
    expect(api.takeSpot).not.toHaveBeenCalled();
    clickButton(el, 'spots.take');
    await settle(fixture);
    expect(api.takeSpot).toHaveBeenCalledWith(101);
    clickButton(el, 'spots.release');
    await settle(fixture);
    expect(api.releaseMySpot).toHaveBeenCalledWith(4);
  });

  it('keeps a spot when the student says no, and reports failures', async () => {
    const { fixture, api, notify } = await render({}, [false]);
    await fixture.componentInstance.releaseSpot(covering);
    expect(api.releaseMySpot).not.toHaveBeenCalled();
    api.withdrawAbsence.mockRejectedValue(new Error('late'));
    await fixture.componentInstance.withdraw(reported);
    expect(notify.error).toHaveBeenCalled();
  });

  it('shows the whole month and moves between months', async () => {
    const { fixture, el, api } = await render();
    clickButton(el, 'student.fullMonth');
    await settle(fixture);
    const month = today.slice(0, 8) + '01';
    expect(api.sessions).toHaveBeenCalledWith(month, expect.any(String));
    clickButton(el, 'student.nextMonth');
    await settle(fixture);
    const nextMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1, 12);
    expect(api.sessions).toHaveBeenLastCalledWith(toIsoDate(nextMonth), expect.any(String));
    clickButton(el, 'student.prevMonth');
    await settle(fixture);
    clickButton(el, 'student.backToUpcoming');
    await settle(fixture);
    expect(textOf(el)).toContain('student.nextDays');
  });

  it('shows the deadline in amber when it is close, and once it has passed', async () => {
    const soon = studentSession({ id: 7, date: addDays(today, 1), deadline: inHours(-1) });
    const { el } = await render({
      sessions: vi
        .fn()
        .mockResolvedValue({ data: [soon], holidays: [], timezone: 'UTC', notice_hours: 4 }),
    });
    expect(textOf(el)).toContain('absences.deadlinePassed');
  });

  it('says when the absence limit is reached instead of offering to report', async () => {
    const full = { can_report: false, limit_reached: true };
    const { el } = await render({
      sessions: vi.fn().mockResolvedValue({
        data: [
          studentSession({ id: 7, date: addDays(today, 1), ...full }),
          studentSession({ id: 8, date: addDays(today, 2), ...full }),
        ],
        holidays: [],
        timezone: 'UTC',
        notice_hours: 4,
        absence_limit: { max: 3, used: { 7: 3 } },
      }),
    });
    const text = textOf(el);
    expect(text).toContain('absences.limitReached');
    expect(text).toContain('absences.limitShort');
    expect(text).not.toContain('absences.cantAttend');
  });

  it('welcomes a student without classes', async () => {
    const { el } = await render({
      sessions: vi
        .fn()
        .mockResolvedValue({ data: [], holidays: [], timezone: 'UTC', notice_hours: 4 }),
      classes: { data: [] },
    });
    expect(textOf(el)).toContain('student');
  });

  it('does not say there are no classes when they could not be loaded', async () => {
    const { el, api, fixture } = await render({
      classes: vi.fn().mockRejectedValue(new Error('x')),
      absences: vi.fn().mockRejectedValue(new Error('x')),
    });
    expect(textOf(el)).toContain('common.loadFailed');
    expect(textOf(el)).not.toContain('student.noClasses');
    api.classes.mockResolvedValue({ data: [] });
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('student.nextClass');
  });

  it('offers to try again when a month could not be loaded', async () => {
    const { el, api, fixture } = await render();
    api.sessions.mockRejectedValue(new Error('x'));
    clickButton(el, 'student.fullMonth');
    await settle(fixture);
    expect(textOf(el)).toContain('common.loadFailed');
    expect(textOf(el)).not.toContain('student.emptyMonth');
  });

  it('says who the student dances with in the coming days, and who asks to', async () => {
    const { el } = await render({
      sessions: vi.fn().mockResolvedValue({
        data: [next, { ...later, partner: { name: 'Ana', coming: false } }],
        holidays: [],
        timezone: 'Europe/Madrid',
        notice_hours: 4,
      }),
    });
    expect(textOf(el.querySelector('app-partner-line')!)).toContain('partners.notComing');
    expect(textOf(el.querySelector('app-partner-asks')!)).toContain('partners.asksYou');
  });

  it("loads again after saying they'll be away", async () => {
    const { fixture, el, api } = await render();
    const open = vi
      .spyOn(TestBed.inject(AwayService), 'open')
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    const button = el.querySelector<HTMLElement>('[data-testid="away"]')!;
    api.sessions.mockClear();
    button.click();
    await settle(fixture);
    expect(api.sessions).not.toHaveBeenCalled();
    button.click();
    await settle(fixture);
    expect(open).toHaveBeenCalledTimes(2);
    expect(api.sessions).toHaveBeenCalled();
  });

  it('leaves a class of today that is over to the month', async () => {
    const over = studentSession({ id: 9, date: today, ends_at: inHours(-1) });
    const { el, fixture } = await render({
      sessions: vi.fn().mockResolvedValue({
        data: [over, next],
        holidays: [],
        timezone: 'Europe/Madrid',
        notice_hours: 4,
      }),
    });
    const classes = () => el.querySelectorAll('[data-testid=agenda] app-session-actions').length;
    expect(classes()).toBe(1);
    clickButton(el, 'student.fullMonth');
    await settle(fixture);
    // Tomorrow's may fall in the next month.
    const both = next.date.slice(0, 7) === today.slice(0, 7) ? 2 : 1;
    expect(classes()).toBe(both);
  });

  it('loads again when they come back, perhaps because of a notification', async () => {
    const { api, el, fixture } = await render();
    api.sessions.mockResolvedValue({
      data: [{ ...next, status: 'cancelled', cancel_reason: 'manual' }],
      holidays: [],
      timezone: 'Europe/Madrid',
      notice_hours: 4,
    });
    TestBed.inject(SchoolClockService).cameBack();
    await settle(fixture);
    expect(el.querySelector('app-next-class')).toBeNull();
    expect(api.partnerRequests).toHaveBeenCalledTimes(2);
  });

  it('keeps the classes to make up on screen when they come back with no connection', async () => {
    const { api, el, fixture } = await render();
    expect(textOf(el)).toContain('3 absences.recoveries');
    api.absences.mockRejectedValue(new Error('offline'));
    TestBed.inject(SchoolClockService).cameBack();
    await settle(fixture);
    expect(api.absences).toHaveBeenCalledTimes(2);
    expect(textOf(el)).toContain('3 absences.recoveries');
  });
});
