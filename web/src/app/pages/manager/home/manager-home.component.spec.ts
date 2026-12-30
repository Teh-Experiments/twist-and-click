import { TestBed } from '@angular/core/testing';
import { StatsApiService } from '../../../core/stats-api.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SessionService } from '../../../core/session.service';
import {
  dashboardAttention,
  counts,
  covering,
  dashboardSession,
  manager,
  school,
} from '../../../../testing/fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
  StandIns,
} from '../../../../testing/providers';
import { CouplesApiService } from '../../../core/couples-api.service';
import { PartnerRequestToApprove } from '../../../core/school.model';
import { partnerRequestToApprove } from '../../../../testing/partners.fixtures';
import { EventsApiService } from '../../../core/events-api.service';
import { eventDate, eventsList, schoolEvent } from '../../../../testing/events.fixtures';
import { ManagerHomeComponent } from './manager-home.component';

type Dashboard = Awaited<ReturnType<StatsApiService['dashboard']>>;

/** A school past "Getting started". */
const allSet: Dashboard['setup'] = {
  disciplines: true,
  rooms: true,
  term: true,
  classes: true,
  email: true,
  scheduled_task: true,
  contact: true,
  students: true,
  invitations: true,
  example_removed: null,
};

describe('ManagerHomeComponent', () => {
  async function render(
    answer: Promise<Omit<Dashboard, 'setup'> & Partial<Dashboard>>,
    events: StandIns<EventsApiService>['all'] = eventsList({ data: [] }),
    requests: PartnerRequestToApprove[] = [],
    now?: string,
  ) {
    const dashboard = vi.fn(async () => ({ setup: allSet, ...(await answer) }));
    const api = mockService(StatsApiService, { dashboard });
    const couples = mockService(CouplesApiService, {
      requests: vi.fn().mockResolvedValueOnce({ data: requests }).mockResolvedValue({ data: [] }),
      approve: UNUSED,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ManagerHomeComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        couples.provider,
        mockService(EventsApiService, { all: events }).provider,
      ],
    });
    TestBed.inject(SessionService).user.set(manager);
    if (now) {
      TestBed.inject(SessionService).school.set(school({ timezone: 'UTC' }));
      TestBed.inject(SchoolClockService).now.set(Date.parse(now));
    }
    const fixture = TestBed.createComponent(ManagerHomeComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, couples: couples.mock, notify: notify.mock };
  }

  const today = dashboardSession({
    id: 1,
    date: '2026-12-18',
    open_spots: { role: 'leader', count: 1 },
    covering: [covering(), covering({ id: 51, level: null, higher_level: false })],
    counts: counts({
      claimed: { leader: 1, follower: 0, total: 1 },
      missing: { role: 'leader', count: 1 },
    }),
  });
  const cancelled = dashboardSession({
    id: 2,
    date: '2026-12-18',
    status: 'cancelled',
    cancel_reason: 'manual',
    class: { ...today.class, teacher_name: null },
  });
  const later = dashboardSession({ id: 3, date: '2026-12-20' });
  const holiday = { cancel_reason: 'holiday' as const, holiday: { id: 1, name: 'Christmas' } };

  it("greets the manager and shows what needs attention and today's classes", async () => {
    const { el } = await render(
      Promise.resolve({
        data: [
          today,
          cancelled,
          later,
          dashboardSession({ id: 4, date: '2026-12-25', status: 'cancelled', ...holiday }),
        ],
        today: '2026-12-18',
        timezone: 'Europe/Madrid',
        notice_hours: 4,
        attention: dashboardAttention({ pending_invitations: 2, mail_configured: false }),
      }),
    );
    const text = textOf(el);
    expect(text).toContain('dashboard.missingLeader');
    expect(text).toContain('dashboard.pendingInvitations');
    expect(text).toContain('Eva Ruiz');
    expect(text).toContain('Intermediate');
    expect(text).toContain('calendar.cancelled');
    expect(text).toContain('dashboard.holidayLine');
    expect(text).toContain('dashboard.noAbsences');
    // The class of today is one row, and its card says "today".
    expect(text).toContain('dashboard.missingLeaderToday');
    expect(el.querySelectorAll('app-attention-list li')).toHaveLength(3);
    expect(el.querySelector('[data-testid="next-class"]')).toBeNull();
    expect(el.querySelector('#today-title')).not.toBeNull();
  });

  it("counts today's open spots as coming, next to the enrolled unless there are more", async () => {
    const stage = async (enrolled: number, coming: number, spots: number, visitors = 0) => {
      TestBed.resetTestingModule();
      const s = dashboardSession({
        date: '2026-12-18',
        counts: counts({
          enrolled: { ...counts().enrolled, total: enrolled },
          coming: { ...counts().coming, total: coming },
          claimed: { leader: spots, follower: 0, total: spots },
          visitors,
        }),
      });
      const { el } = await render(
        Promise.resolve({
          data: [s, { ...s, id: 9, status: 'cancelled' as const }],
          today: '2026-12-18',
          timezone: 'UTC',
          notice_hours: 4,
          attention: dashboardAttention(),
        }),
      );
      return textOf(el.querySelector<HTMLElement>('app-stage section')!);
    };
    const full = await stage(12, 12, 1);
    expect(full).toMatch(/dashboard\.comingToday\s*12\s*dashboard\.ofEnrolled/);
    expect(full).toContain('spots.claimedCount.one');
    const beyond = await stage(13, 16, 3);
    expect(beyond).toMatch(/dashboard\.comingToday\s*16/);
    expect(beyond).not.toContain('dashboard.ofEnrolled');
    expect(beyond).toContain('spots.claimedCount.other');
    expect(await stage(12, 11, 0)).not.toMatch(/spots\.claimedCount|visitors\.count/);
    const visited = await stage(12, 13, 0, 1);
    expect(visited).toMatch(/dashboard\.comingToday\s*12\s*dashboard\.ofEnrolled/);
    expect(visited).toContain('visitors.count.one');
  });

  it('shows the next events but not drafts, and nothing when they cannot be loaded', async () => {
    const dashboard = () =>
      Promise.resolve({
        data: [today],
        today: '2026-12-18',
        timezone: 'UTC',
        notice_hours: 4,
        attention: dashboardAttention(),
      });
    const list = eventsList({
      data: [
        schoolEvent({ dates: [eventDate({ starts_on: '2026-12-19' })] }),
        schoolEvent({ id: 8, state: 'draft', dates: [eventDate({ starts_on: '2026-12-19' })] }),
      ],
    });
    let { el } = await render(dashboard(), list);
    expect(el.querySelector('[data-testid="next-events"]')).not.toBeNull();
    expect(el.querySelector('a[href="/manager/events/7"]')).not.toBeNull();
    expect(el.querySelector('a[href="/manager/events/8"]')).toBeNull();
    TestBed.resetTestingModule();
    ({ el } = await render(dashboard(), vi.fn().mockRejectedValue(new Error('x'))));
    expect(el.querySelector('[data-testid="next-events"]')).toBeNull();
  });

  it('shows the partner requests to approve, and loads the day again after answering one', async () => {
    const dashboard = (partner_requests: number) => ({
      data: [today],
      today: '2026-12-18',
      timezone: 'UTC',
      notice_hours: 4,
      attention: dashboardAttention({ partner_requests }),
    });
    const quiet = { ...dashboard(1), data: [dashboardSession({ date: '2026-12-18' })] };
    const { el, fixture, api, couples } = await render(Promise.resolve(quiet), undefined, [
      partnerRequestToApprove(),
    ]);
    expect(textOf(el.querySelector('app-partner-requests')!)).toContain('partners.bothAgree');
    // Not "all good" while a couple waits.
    expect(textOf(el)).not.toContain('dashboard.allGood');
    api.dashboard.mockResolvedValue({ ...quiet, attention: dashboard(0).attention });
    clickButton(el, 'partners.approve');
    await settle(fixture);
    expect(couples.approve).toHaveBeenCalledWith(71, 'leader');
    expect(api.dashboard).toHaveBeenCalledTimes(2);
    expect(el.querySelector('[data-testid=partner-request]')).toBeNull();
    expect(textOf(el)).toContain('dashboard.allGood');
  });

  it('says when all is well and there are no classes', async () => {
    const { el } = await render(
      Promise.resolve({
        data: [],
        today: '2026-12-18',
        timezone: 'UTC',
        notice_hours: 4,
        attention: dashboardAttention(),
      }),
    );
    expect(textOf(el)).toContain('dashboard.noSessions');
    expect(textOf(el)).not.toContain('manager.setup.');
  });

  it('between terms, still shows what needs attention', async () => {
    const term_change = {
      term: 'Autumn',
      ends_on: '2026-12-10',
      next: null,
      unanswered: 3,
      to_enrol: 0,
    };
    const { el } = await render(
      Promise.resolve({
        data: [],
        today: '2026-12-18',
        timezone: 'UTC',
        notice_hours: 4,
        attention: dashboardAttention({ term_change }),
      }),
    );
    expect(textOf(el)).toContain('dashboard.noSessions');
    expect(el.querySelector('a[href="/manager/enrolments/term-change"]')).not.toBeNull();
  });

  it('shows Getting started while a first step is to do, also with classes', async () => {
    const setup = {
      disciplines: true,
      rooms: true,
      term: true,
      classes: true,
      email: false,
      scheduled_task: false,
      contact: true,
      students: false,
      invitations: false,
      example_removed: null,
    };
    const base = {
      today: '2026-12-18',
      timezone: 'UTC',
      notice_hours: 4,
      attention: dashboardAttention({ mail_configured: false }),
      setup,
    };
    let { fixture, el } = await render(Promise.resolve({ ...base, data: [] }));
    expect(el.querySelector('app-getting-started')).not.toBeNull();
    expect(textOf(el)).not.toContain('dashboard.noSessions');

    TestBed.resetTestingModule();
    ({ fixture, el } = await render(Promise.resolve({ ...base, data: [later] })));
    expect(el.querySelector('app-getting-started')).not.toBeNull();
    expect(el.querySelector('#attention-title')).not.toBeNull();

    // Never in the public demo, which keeps most of those steps closed.
    TestBed.inject(SessionService).demo.set(true);
    fixture.detectChanges();
    expect(el.querySelector('app-getting-started')).toBeNull();

    // Only the optional scheduled task left: one line, under today's work.
    TestBed.resetTestingModule();
    const all = { ...setup, email: true, students: true, invitations: true };
    ({ el } = await render(Promise.resolve({ ...base, setup: all, data: [later] })));
    expect(textOf(el)).toContain('manager.setup.readyTitle');
    const order = [...el.querySelectorAll('app-attention-list, app-getting-started')];
    expect(order.map((x) => x.localName)).toEqual(['app-attention-list', 'app-getting-started']);
  });

  it('shows the next class on a day without classes, and no empty Today box', async () => {
    const { el } = await render(
      Promise.resolve({
        data: [
          dashboardSession({ id: 5, date: '2026-12-19', status: 'cancelled', ...holiday }),
          later,
        ],
        today: '2026-12-18',
        timezone: 'UTC',
        notice_hours: 4,
        attention: dashboardAttention(),
      }),
    );
    expect(textOf(el)).toContain('dashboard.noneToday');
    const next = el.querySelector<HTMLAnchorElement>('[data-testid="next-class"]')!;
    expect(next.getAttribute('href')).toBe('/manager/sessions/3');
    expect(textOf(next)).toContain('dashboard.nextClass');
    expect(el.querySelector('#today-title')).toBeNull();
  });

  it('reports a failed load', async () => {
    const { el } = await render(Promise.reject(new Error('offline')));
    expect(textOf(el)).toContain('common.loadFailed');
  });

  it("moves on to the new day by itself, with that day's classes", async () => {
    const day = (date: string) =>
      Promise.resolve({
        data: [{ ...today, date }],
        today: date,
        timezone: 'UTC',
        notice_hours: 4,
        attention: dashboardAttention(),
      });
    const { fixture, el, api } = await render(
      day('2026-12-18'),
      undefined,
      [],
      '2026-12-18T23:59Z',
    );
    expect(textOf(el)).toContain('18');
    api.dashboard.mockReturnValue(day('2026-12-19'));
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-19T00:00:30Z'));
    await settle(fixture);
    expect(api.dashboard).toHaveBeenCalledTimes(2);
    expect(textOf(el.querySelector<HTMLElement>('header')!)).toContain('19');
  });
});
