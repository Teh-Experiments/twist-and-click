import { notFoundError } from '../../../../testing/auth.fixtures';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { SetupApiService } from '../../../core/setup-api.service';
import { ClassesApiService } from '../../../core/classes-api.service';
import { StatsApiService } from '../../../core/stats-api.service';
import { SessionDetail } from '../../../core/school.model';
import {
  classStatsDetail,
  counts,
  danceClass,
  room,
  sessionDetail,
  visitor,
} from '../../../../testing/fixtures';
import { ClassDialogComponent } from '../calendar/class-dialog/class-dialog.component';
import {
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  mockServices,
  provideTestApp,
  settle,
  UNUSED,
  textOf,
  later,
} from '../../../../testing/providers';
import { SessionRecapComponent } from '../../../shared/recaps/session-recap/session-recap.component';
import { SessionDatesApiService } from '../../../core/session-dates-api.service';
import { SessionChangesService } from './session-changes.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SessionDetailComponent } from './session-detail.component';

type Page = SessionDetailComponent & {
  update(c: object): Promise<void>;
  cancel(): Promise<void>;
  restore(): Promise<void>;
  move(): Promise<void>;
  cover(): Promise<void>;
};

describe('SessionDetailComponent', () => {
  async function render(
    detail: SessionDetail = sessionDetail(),
    answers: unknown[] = [],
    dialogs = mockDialogs(...answers),
    load = vi.fn(() => Promise.resolve({ data: detail })),
  ) {
    const api = mockServices([SetupApiService, SessionDatesApiService, StatsApiService], {
      settleTeacher: UNUSED,
      get: load,
      update: vi.fn().mockResolvedValue({}),
      recordAbsence: vi.fn().mockResolvedValue({}),
      removeAbsence: vi.fn().mockResolvedValue({}),
      releaseSpot: vi.fn().mockResolvedValue({}),
      addVisitor: vi.fn().mockResolvedValue({}),
      removeVisitor: vi.fn().mockResolvedValue({}),
      priceVisitor: vi.fn().mockResolvedValue(null),
      classStats: vi.fn().mockResolvedValue(classStatsDetail()),
    });
    const classes = mockService(ClassesApiService, { list: [danceClass()] });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [SessionDetailComponent],
      providers: [
        provideTestApp(),
        api.provider,
        classes.provider,
        notify.provider,
        dialogs.provider,
      ],
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const fixture = TestBed.createComponent(SessionDetailComponent);
    fixture.componentRef.setInput('id', String(detail.id));
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      page: fixture.componentInstance as Page,
      api: api.mock,
      classes: classes.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  afterEach(() => vi.unstubAllGlobals());

  it('adds a visitor and takes one off the list, once confirmed', async () => {
    const visiting = { name: 'Rui', role: 'leader', note: 'From Lisbon' };
    const { el, fixture, api, notify } = await render(
      sessionDetail({ visitors: [visitor()] }),
      [],
      formDialogs(visiting, undefined, true, false),
    );
    const click = async (text: string) => {
      clickButton(el, text);
      await settle(fixture);
    };
    await click('visitors.add');
    expect(api.addVisitor).toHaveBeenCalledWith(100, visiting);
    expect(notify.success).toHaveBeenCalledWith('visitors.added');
    expect(api.get).toHaveBeenCalledTimes(2);
    // Closed without an answer: it may have been saved all the same.
    await click('visitors.add');
    expect(api.get).toHaveBeenCalledTimes(3);
    await click('visitors.remove');
    expect(api.removeVisitor).toHaveBeenCalledWith(80);
    await click('visitors.remove');
    expect(api.removeVisitor).toHaveBeenCalledTimes(1);
  });

  it('changes what a visitor pays', async () => {
    const { el, fixture, api } = await render(
      sessionDetail({ visitors: [visitor()] }),
      [],
      formDialogs({ price: 9 }, undefined),
    );
    const change = async () => {
      el.querySelector<HTMLButtonElement>('[data-testid=visitor-price]')!.click();
      await settle(fixture);
    };
    await change();
    expect(api.priceVisitor).toHaveBeenCalledWith(80, 9);
    expect(api.get).toHaveBeenCalledTimes(2);
    await change();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  const started = () => new Date(Date.now() - 2 * 3600_000).toISOString();

  it('shows how a date that has started went against the rest of the term', async () => {
    const { el, api } = await render(sessionDetail({ starts_at: started() }));
    expect(api.classStats).toHaveBeenCalledWith(10, 7);
    const how = el.querySelector<HTMLElement>('[data-testid="how-it-went"]')!;
    const text = textOf(how);
    expect(text).toContain('session.cameOf');
    expect(text).toContain('session.average');
    // 3 of 4 came on the 1st and on the 8th: both the lowest.
    expect(text).toContain('session.lowest');
    expect(text).toContain('stats.missing.follower');
    expect(text).toMatch(/session\.spotsOpened.*session\.spotsTaken.*session\.spotsEmpty/s);
    expect(how.querySelector('app-line-chart')).not.toBeNull();
    expect(how.querySelector('a')!.getAttribute('href')).toBe('/manager/stats/classes/10?term=7');
  });

  it('looks back on a date already held: no figures or deadline, the roster in the past', async () => {
    const { el, fixture, api } = await render(sessionDetail({ starts_at: started() }));
    expect(el.querySelector('app-session-figures')).toBeNull();
    expect(textOf(el)).not.toContain('session.deadline');
    expect(el.querySelector('.page-split')).toBeNull();
    const text = textOf(el.querySelector('app-session-roster')!);
    expect(text).toContain('session.came');
    expect(text).toContain('session.didNotCome');
    clickButton(el, 'session.markNoShow');
    await settle(fixture);
    expect(api.recordAbsence).toHaveBeenCalledWith(100, 30);
  });

  it('leaves out "How it went" before the class, for a cancelled date and for a date not held', async () => {
    const before = await render();
    expect(before.api.classStats).not.toHaveBeenCalled();
    expect(before.el.querySelector('[data-testid="how-it-went"]')).toBeNull();
    TestBed.resetTestingModule();
    const cancelled = await render(sessionDetail({ starts_at: started(), status: 'cancelled' }));
    expect(cancelled.api.classStats).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    const other = await render(sessionDetail({ id: 555, starts_at: started() }));
    expect(other.api.classStats).toHaveBeenCalled();
    expect(other.el.querySelector('[data-testid="how-it-went"]')).toBeNull();
  });

  it('shows a class not danced in pairs, and a single date, without balance, spots or chart', async () => {
    const stats = classStatsDetail({ partnered: false });
    stats.sessions = [stats.sessions[1]];
    const detail = sessionDetail({
      id: 101,
      starts_at: started(),
      class: {
        ...sessionDetail().class,
        discipline: { id: 2, name: 'Solo', partnered: false, colour: null },
      },
    });
    const { el, api, fixture } = await render(detail);
    api.get.mockResolvedValue({ data: { ...detail } });
    api.classStats.mockResolvedValue(stats);
    await fixture.componentInstance['loaded'].reload();
    await settle(fixture);
    const how = el.querySelector<HTMLElement>('[data-testid="how-it-went"]')!;
    expect(textOf(how)).not.toContain('session.balanceCame');
    expect(textOf(how)).not.toContain('session.lowest');
    expect(how.querySelector('app-line-chart')).toBeNull();
  });

  it('edits the weekly class from the menu, and goes to the calendar if the date went', async () => {
    const { fixture, page, api, notify, dialogs } = await render(sessionDetail(), [true, true]);
    await page.editClass();
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledWith(
      ClassDialogComponent,
      { danceClass: danceClass() },
      'lg',
    );
    expect(notify.success).not.toHaveBeenCalled(); // the dialog says it
    expect(api.get).toHaveBeenCalledTimes(2);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    api.get.mockRejectedValueOnce(new Error('gone'));
    await page.editClass();
    expect(navigate).toHaveBeenCalledWith('/manager/calendar');
  });

  it('leaves the date they have stepped to on screen when the last one is edited', async () => {
    const { fixture, page, api } = await render(sessionDetail(), [true]);
    const old = later<{ data: ReturnType<typeof sessionDetail> }>();
    api.get.mockReturnValueOnce(old.promise);
    const editing = page.editClass();
    await settle(fixture);
    api.get.mockResolvedValue({ data: sessionDetail({ id: 101 }) });
    fixture.componentRef.setInput('id', '101');
    await settle(fixture);
    old.resolve({ data: sessionDetail() });
    await editing;
    expect(page['detail']()!.id).toBe(101);
  });

  it('opens the weekly class once for a double click', async () => {
    const { page, dialogs } = await render();
    await Promise.all([page.editClass(), page.editClass()]);
    expect(dialogs.open).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the weekly class is not found or the form is closed, and reports errors', async () => {
    const { page, classes, notify, dialogs } = await render();
    await page.editClass();
    expect(dialogs.open).toHaveBeenCalledTimes(1);
    expect(notify.success).not.toHaveBeenCalled();
    classes.list.mockResolvedValueOnce([]);
    await page.editClass();
    expect(dialogs.open).toHaveBeenCalledTimes(1);
    classes.list.mockRejectedValueOnce(new Error('x'));
    await page.editClass();
    expect(notify.error).toHaveBeenCalled();
  });

  it('puts editing the weekly class and blocking spots beside the menu on wide screens', async () => {
    const { fixture, el, api, dialogs } = await render(sessionDetail(), [true, true]);
    el.querySelector<HTMLButtonElement>('[data-testid="block-spots"]')!.click();
    await settle(fixture);
    expect(api.update).toHaveBeenCalledWith(100, { open_spots_blocked: true });
    el.querySelector<HTMLButtonElement>('[data-testid="edit-class"]')!.click();
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledWith(ClassDialogComponent, expect.anything(), 'lg');
  });

  it('has no spots to block on a cancelled date', async () => {
    const { el } = await render(sessionDetail({ status: 'cancelled' }), [true, true]);
    expect(el.querySelector('[data-testid="edit-class"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="block-spots"]')).toBeNull();
  });

  it('explains the balance in a tooltip on the status', async () => {
    const { el } = await render(
      sessionDetail({ counts: counts({ missing: { role: 'leader', count: 2 } }) }),
    );
    expect(el.querySelector('[data-testid="status-hint"]')!.getAttribute('tabindex')).toBe('0');
  });

  it('opens another date of the term from the chart', async () => {
    const { fixture, el } = await render(sessionDetail({ starts_at: started() }));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const zones = el.querySelectorAll<SVGRectElement>(
      '[data-testid="how-it-went"] rect[fill="transparent"]',
    );
    zones[1].dispatchEvent(new Event('click'));
    await settle(fixture);
    expect(navigate).toHaveBeenCalledWith(
      ['/manager/sessions', classStatsDetail().sessions[1].id],
      { replaceUrl: true },
    );
  });

  it('steps to the previous and next date of the class', async () => {
    const { fixture, el, api } = await render(sessionDetail({ previous_id: 99, next_id: null }));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const next = [...el.querySelectorAll('button')].find((b) =>
      b.textContent!.includes('session.nextDate'),
    )!;
    expect(next.disabled).toBe(true);
    clickButton(el, 'session.previousDate');
    await settle(fixture);
    expect(navigate).toHaveBeenCalledWith(['/manager/sessions', 99], { replaceUrl: true });
    fixture.componentRef.setInput('id', '99');
    await settle(fixture);
    expect(api.get).toHaveBeenLastCalledWith(99);
  });

  it('lets nothing be done to the last date while the next one is on its way', async () => {
    const { fixture, el, api } = await render();
    const still = () => {
      const roster = el.querySelector<HTMLElement>('app-session-roster')!;
      const inert = [
        !!roster.inert || !!roster.closest<HTMLElement>('.page-main')?.parentElement!.inert,
        el.querySelector<HTMLElement>('app-date-notices')!.inert,
        el.querySelector<HTMLElement>('[actions]')!.inert,
      ];
      // All of them, or none.
      expect(new Set(inert).size).toBe(1);
      return inert[0];
    };
    expect(still()).toBe(false);
    const next = later<{ data: ReturnType<typeof sessionDetail> }>();
    api.get.mockReturnValueOnce(next.promise);
    fixture.componentRef.setInput('id', '101');
    await settle(fixture);
    expect(still()).toBe(true);
    next.resolve({ data: sessionDetail({ id: 101 }) });
    await settle(fixture);
    expect(still()).toBe(false);
  });

  it('shows who is coming by role, who covers a spot and who is not coming', async () => {
    const { el, api } = await render();
    expect(api.get).toHaveBeenCalledWith(100);
    const text = textOf(el);
    expect(text).toContain('session.leaders');
    expect(text).toContain('session.bothRoles');
    expect(text).toContain('session.noRole');
    expect(text).toContain('Eva Ruiz');
    expect(text).toContain('Sara León');
    expect(text).toContain('dashboard.balanced');
  });

  it('marks a student absent and reloads', async () => {
    const { fixture, el, api, notify } = await render();
    clickButton(el, 'session.markAbsent');
    await settle(fixture);
    expect(api.recordAbsence).toHaveBeenCalledWith(100, 30);
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('removes an absence, which the server asks about when it must, and releases a spot after asking', async () => {
    const { fixture, el, api, dialogs } = await render(sessionDetail(), [false, true]);
    clickButton(el, 'session.removeAbsence');
    await settle(fixture);
    expect(api.removeAbsence).toHaveBeenCalledWith(70, false);
    clickButton(el, 'spots.managerRelease');
    await settle(fixture);
    expect(api.releaseSpot).not.toHaveBeenCalled();
    clickButton(el, 'spots.managerRelease');
    await settle(fixture);
    expect(api.releaseSpot).toHaveBeenCalledWith(50);
    // Before the class they get an email; once it has started there is nothing to tell.
    expect(dialogs.open.mock.lastCall![1].message).toBe('spots.managerReleaseTell');
    TestBed.resetTestingModule();
    const past = await render(sessionDetail({ starts_at: started() }), [true]);
    clickButton(past.el, 'spots.managerRelease');
    expect(past.dialogs.open.mock.lastCall![1].message).toBe('spots.managerReleaseConfirm');
  });

  it('cancels, moves and settles the date, and loads it again after a change', async () => {
    const absence = {
      id: 3,
      user_id: 40,
      name: 'Lucía',
      note: null,
      handled: false,
      replaced: false,
    };
    const usual = { start: '18:00', end: '19:00', duration_minutes: 60, room: room() };
    const detail = sessionDetail({ teachers_away: [absence], usual });
    const { fixture, el, page, api } = await render(detail);
    const changes = TestBed.inject(SessionChangesService);
    const cancel = vi.spyOn(changes, 'cancel').mockResolvedValueOnce(false).mockResolvedValue(true);
    const move = vi.spyOn(changes, 'move').mockResolvedValueOnce(false).mockResolvedValue(true);
    const back = vi.spyOn(changes, 'moveBack').mockResolvedValue(true);
    const answer = vi.fn();
    vi.spyOn(changes, 'teachers').mockImplementation(answer);
    vi.spyOn(changes, 'teachersBack').mockImplementation(answer);
    for (const yes of [false, true, false, true]) answer.mockResolvedValueOnce(yes);
    for (const act of [
      () => page.cancel(),
      () => page.move(),
      () => page.teachers(),
      () => page.teachersBack(),
    ]) {
      api.get.mockClear();
      await act();
      expect(api.get).not.toHaveBeenCalled();
      await act();
      expect(api.get).toHaveBeenCalledTimes(1);
    }
    expect(cancel).toHaveBeenCalledWith(detail);
    expect(move).toHaveBeenCalledWith(detail);
    clickButton(el, 'session.moveBack');
    await settle(fixture);
    expect(back).toHaveBeenCalledWith(detail, usual);

    clickButton(el, 'session.settle');
    await settle(fixture);
    expect(api.settleTeacher).toHaveBeenCalledWith(3, true);
  });

  it('puts a cancelled date back on, asking only while there is someone to tell', async () => {
    const off = { status: 'cancelled' as const, cancel_reason: 'manual' as const };
    const next = sessionDetail(off);
    const { page, api } = await render(next);
    const restore = vi
      .spyOn(TestBed.inject(SessionChangesService), 'restore')
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    api.get.mockClear();
    await page.restore();
    expect(api.get).not.toHaveBeenCalled();
    await page.restore();
    expect(restore).toHaveBeenCalledWith(next);
    expect(api.get).toHaveBeenCalledTimes(1);
    TestBed.resetTestingModule();
    const past = { starts_at: '2020-01-01T18:00:00Z', ends_at: '2020-01-01T19:00:00Z' };
    const over = await render(sessionDetail({ ...off, ...past }));
    await over.page.restore();
    expect(over.api.update).toHaveBeenCalledWith(100, { status: 'scheduled' });
  });

  it('has no menu beside its buttons on a date that a holiday calls off, which it would leave empty', async () => {
    const off = { status: 'cancelled' as const, cancel_reason: 'holiday' as const };
    const { el } = await render(sessionDetail(off));
    expect(el.querySelector('button[aria-label="nav.more"]')!.className).toContain('xl:hidden');
    TestBed.resetTestingModule();
    const usual = await render();
    const more = usual.el.querySelector('button[aria-label="nav.more"]')!;
    expect(more.className).not.toContain('xl:hidden');
  });

  it('offers to cancel for good a date with its own time that a holiday calls off', async () => {
    const usual = {
      start: '19:00',
      end: '20:15',
      duration_minutes: 75,
      room: room(),
    };
    const off = { status: 'cancelled' as const, cancel_reason: 'holiday' as const };
    const next = sessionDetail({ ...off, usual });
    const { fixture, el, api } = await render(next);
    const menu = async (root: HTMLElement) => {
      root.querySelector<HTMLElement>('button[aria-label="nav.more"]')!.click();
      await settle(fixture);
      return textOf(document.body);
    };
    const good = vi
      .spyOn(TestBed.inject(SessionChangesService), 'cancelForGood')
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    api.get.mockClear();
    expect(await menu(el)).toContain('calendar.cancelForGood');
    clickButton(document.body, 'calendar.cancelForGood');
    await settle(fixture);
    expect(good).toHaveBeenCalledWith(next);
    expect(api.get).not.toHaveBeenCalled();
    await menu(el);
    clickButton(document.body, 'calendar.cancelForGood');
    await settle(fixture);
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('offers to fill the missing role until the class ends', async () => {
    const counts = { ...sessionDetail().counts, missing: { role: 'leader' as const, count: 1 } };
    const { el, page, api } = await render(sessionDetail({ counts }));
    const cover = vi
      .spyOn(TestBed.inject(SessionChangesService), 'cover')
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    api.get.mockClear();
    clickButton(el, 'spots.hand.open');
    await page.cover();
    expect(cover).toHaveBeenCalledTimes(2);
    expect(api.get).toHaveBeenCalledTimes(1);
    TestBed.resetTestingModule();
    const past = { starts_at: '2020-01-01T18:00:00Z', ends_at: '2020-01-01T19:00:00Z' };
    const over = await render(sessionDetail({ counts, ...past }));
    expect(over.el.querySelector('[data-testid=cover-row]')).toBeNull();
  });

  it('blocks the spots of the date', async () => {
    const { page, api } = await render();
    await page.update({ open_spots_blocked: true });
    expect(api.update).toHaveBeenLastCalledWith(100, { open_spots_blocked: true });
  });

  it('shows a cancelled session without the student actions', async () => {
    const { el } = await render(
      sessionDetail({
        status: 'cancelled',
        cancel_reason: 'holiday',
        holiday: { id: 1, name: 'Christmas' },
      }),
    );
    expect(textOf(el)).toContain('Christmas');
    expect(textOf(el)).not.toContain('session.markAbsent');
  });

  it('shows open spots and an empty roster', async () => {
    const { el } = await render(
      sessionDetail({
        students: [],
        covering: [],
        open_spots: { role: 'follower', count: 2 },
        counts: counts({ claimed: { leader: 1, follower: 0, total: 1 } }),
      }),
    );
    expect(textOf(el)).toContain('session.noStudents');
  });

  it('makes blocked open spots stand out, and lets a day be unblocked', async () => {
    const base = sessionDetail();
    const { el, api } = await render(sessionDetail({ open_spots_blocked: true, open_spots: null }));
    expect(el.querySelector('.spots-blocked')).not.toBeNull();
    expect(textOf(el)).toContain('session.spotsBlockedChip');
    expect(textOf(el)).toContain('session.spotsBlockedSession');
    clickButton(el, 'calendar.unblockSpots');
    expect(api.update).toHaveBeenCalledWith(base.id, { open_spots_blocked: false });
  });

  it('says spots are blocked for the whole class, without an unblock button', async () => {
    const base = sessionDetail();
    const { el } = await render(
      sessionDetail({ class: { ...base.class, open_spots_blocked: true }, open_spots: null }),
    );
    expect(textOf(el)).toContain('session.spotsBlockedClass');
    expect(textOf(el)).not.toContain('calendar.unblockSpots');
  });

  it('reports errors from loading and from actions', async () => {
    const { fixture, el, api, notify } = await render();
    api.recordAbsence.mockRejectedValue(new Error('x'));
    clickButton(el, 'session.markAbsent');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);
    api.get.mockRejectedValue(new Error('gone'));
    await fixture.componentInstance['loaded'].reload();
    expect(notify.error).toHaveBeenCalledTimes(2);
  });

  it('says that a deleted date is no longer here', async () => {
    const { fixture, el, api } = await render();
    api.get.mockRejectedValue(notFoundError);
    fixture.componentRef.setInput('id', '12345');
    await settle(fixture);
    expect(textOf(el)).toContain('common.notFound');
    expect(textOf(el)).not.toContain('common.tryAgain');
  });

  it('offers to add the recap once the class has ended', async () => {
    const { fixture, el, api } = await render(sessionDetail({ can_add_recap: true }));
    expect(el.querySelector('[data-testid="add-recap"]')).not.toBeNull();
    fixture.debugElement
      .query(By.directive(SessionRecapComponent))
      .componentInstance.changed.emit();
    await settle(fixture);
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('offers to write notes in a school without recap videos', async () => {
    const { el } = await render(sessionDetail({ can_add_note: true }));
    expect(el.querySelector('[data-testid="add-notes"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="add-recap"]')).toBeNull();
  });

  it('offers to try again when the date, or how it went, could not be loaded', async () => {
    const detail = sessionDetail({ starts_at: started() });
    const load = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ data: detail });
    const { fixture, el, api } = await render(detail, [], mockDialogs(), load);
    expect(textOf(el)).toContain('common.loadFailed');
    api.classStats.mockRejectedValueOnce(new Error('x'));
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    // The date is there; only how it went is missing.
    expect(el.querySelector('app-session-roster')).not.toBeNull();
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).not.toContain('common.loadFailed');
    expect(el.querySelector('[data-testid="how-it-went"]')).not.toBeNull();
  });

  it('loads again when they come back, perhaps because of a notification', async () => {
    const { api, fixture } = await render();
    TestBed.inject(SchoolClockService).cameBack();
    await settle(fixture);
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});
