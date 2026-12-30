import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SetupApiService } from '../../../core/setup-api.service';
import { ClassesApiService } from '../../../core/classes-api.service';
import { SessionDatesApiService } from '../../../core/session-dates-api.service';
import { addDays, startOfWeek, toIsoDate } from '../../../shared/dates.utils';
import {
  calendarSession,
  classSummary,
  danceClass,
  discipline,
  room,
  term,
} from '../../../../testing/fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  mockServices,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../testing/providers';
import { EventsApiService } from '../../../core/events-api.service';
import { SchoolEvent } from '../../../core/models/event.model';
import { eventDate, schoolEvent } from '../../../../testing/events.fixtures';
import { CalendarComponent } from './calendar.component';
import { ClassDialogComponent } from './class-dialog/class-dialog.component';

describe('CalendarComponent', () => {
  const monday = startOfWeek(toIsoDate(new Date()));
  /** A term over this week and the weeks around it. */
  const thisTerm = term({ starts_on: addDays(monday, -30), ends_on: addDays(monday, 30) });
  const small = room({ id: 5, name: 'Small room' });
  let events: StandIns<EventsApiService>['all'] = { data: [] as SchoolEvent[] };
  beforeEach(() => (events = { data: [] }));

  async function render(
    sessions = vi.fn(week),
    { classes: list, ...over }: Record<string, unknown> = {},
    dialogs = mockDialogs(),
    roomParam?: string,
  ) {
    const api = mockServices([SetupApiService, SessionDatesApiService], {
      list: sessions,
      disciplines: [discipline()],
      rooms: [room(), small],
      terms: [thisTerm],
      ...over,
    });
    const classes = mockService(ClassesApiService, {
      list: [
        danceClass({
          teachers: [
            { id: 1, name: 'Ana' },
            { id: 2, name: 'Leo' },
          ],
        }),
        danceClass({ id: 11, weekday: 3, room_id: 5, room: small }),
        danceClass({ id: 12, weekday: 5, active: false, teacher_name: null }),
      ],
      ...(list ? { list: list as never } : {}),
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [CalendarComponent],
      providers: [
        provideTestApp(),
        api.provider,
        classes.provider,
        notify.provider,
        dialogs.provider,
        mockService(EventsApiService, { all: events }).provider,
      ],
    });
    const fixture = TestBed.createComponent(CalendarComponent);
    if (roomParam) fixture.componentRef.setInput('room', roomParam);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      classes: classes.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  function week() {
    return Promise.resolve({
      timezone: 'UTC',
      data: [
        calendarSession({
          date: addDays(monday, 1),
          counts: {
            enrolled: 10,
            coming: 8,
            claimed: 0,
            visitors: 0,
            missing: { role: 'leader', count: 2 },
          },
        }),
        calendarSession({
          id: 2,
          date: addDays(monday, 3),
          status: 'cancelled',
          cancel_reason: 'holiday',
          holiday: { id: 1, name: 'Christmas' },
        }),
        calendarSession({
          id: 3,
          date: addDays(monday, 3),
          open_spots_blocked: true,
          class: classSummary({ id: 11, room: { id: 5, name: 'Small room' }, teacher_name: null }),
        }),
      ],
    });
  }

  /** The week grid shown from 1024 px. */
  const grid = (el: HTMLElement) => el.querySelector<HTMLElement>('.lg\\:grid')!;

  it('shows the week with time, class, room, teacher and who is coming', async () => {
    const sessions = vi.fn(week);
    const { el } = await render(sessions);
    expect(sessions).toHaveBeenCalledWith(monday, addDays(monday, 6));
    const text = textOf(grid(el));
    expect(text).toContain('19:00–20:00');
    expect(text).toContain('Lindy Hop · Beginners');
    expect(text).toContain('Big room · Marta');
    expect(text).toContain('8/10');
    expect(text).toContain('Christmas');
    expect(text).toContain('calendar.spotsBlocked');
    expect(grid(el).querySelector('a')!.getAttribute('href')).toBe('/manager/sessions/100');
    expect(el.querySelector('[data-testid="no-term"]')).toBeNull();
  });

  it('narrows the days that have nothing on them', async () => {
    const { el } = await render();
    const columns = grid(el).style.gridTemplateColumns.split(/ (?=minmax)/);
    expect(columns).toHaveLength(7);
    // Tuesday and Thursday have dates; the others have none.
    expect(columns[1]).toMatch(/^minmax\(0(px)?, 1fr\)$/);
    expect(columns[3]).toMatch(/^minmax\(0(px)?, 1fr\)$/);
    expect(columns[0]).toBe('minmax(5.75rem, 0.5fr)');
  });

  it('filters the week by room', async () => {
    const { fixture, el } = await render();
    expect(grid(el).querySelectorAll('a').length).toBe(3);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    clickButton(el, 'Small room');
    await settle(fixture);
    expect(grid(el).querySelectorAll('a').length).toBe(1);
    // In the address, so coming back from a class finds the same room.
    expect(navigate).toHaveBeenLastCalledWith(
      [],
      expect.objectContaining({ queryParams: { room: 5 } }),
    );
    clickButton(el, 'timetable.allRooms');
    await settle(fixture);
    expect(grid(el).querySelectorAll('a').length).toBe(3);
  });

  it('opens on the room in the address', async () => {
    const { el } = await render(undefined, {}, undefined, '5');
    expect(grid(el).querySelectorAll('a').length).toBe(1);
  });

  it('adds a class from the header or a day, in the room shown', async () => {
    const dialogs = mockDialogs(true);
    const { fixture, el, api, classes, notify } = await render(vi.fn(week), {}, dialogs);
    clickButton(el, 'timetable.addClass');
    await settle(fixture);
    expect(dialogs.mock.open).toHaveBeenCalledWith(
      ClassDialogComponent,
      expect.objectContaining({ defaults: { weekday: 1, room_id: undefined, from: monday } }),
      'lg',
    );
    expect(notify.success).not.toHaveBeenCalled(); // the dialog says it
    expect(classes.list).toHaveBeenCalledTimes(2);
    expect(api.list).toHaveBeenCalledTimes(2);
    clickButton(el, 'Small room');
    await settle(fixture);
    const wednesday = grid(el).querySelectorAll('section')[2];
    wednesday.querySelector<HTMLButtonElement>('h2 button')!.click();
    await settle(fixture);
    expect(dialogs.mock.open).toHaveBeenLastCalledWith(
      ClassDialogComponent,
      expect.objectContaining({ defaults: { weekday: 3, room_id: 5, from: monday } }),
      'lg',
    );
  });

  it('edits the weekly class of a date with its pencil', async () => {
    const { fixture, el, dialogs } = await render();
    grid(el).querySelector<HTMLButtonElement>('button[aria-label^="calendar.editWeekly"]')!.click();
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledWith(
      ClassDialogComponent,
      expect.objectContaining({ danceClass: expect.objectContaining({ id: 10 }) }),
      'lg',
    );
  });

  it('opens the form once the weekly classes have come when the pencil is clicked before', async () => {
    let come!: (classes: unknown[]) => void;
    const classes = () => new Promise((resolve) => (come = resolve));
    const { fixture, el, dialogs } = await render(vi.fn(week), { classes });
    grid(el).querySelector<HTMLButtonElement>('button[aria-label^="calendar.editWeekly"]')!.click();
    await settle(fixture);
    expect(dialogs.open).not.toHaveBeenCalled();
    come([danceClass()]);
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledExactlyOnceWith(
      ClassDialogComponent,
      expect.objectContaining({
        danceClass: expect.objectContaining({ id: 10 }),
        rooms: expect.arrayContaining([expect.objectContaining({ id: 5 })]),
      }),
      'lg',
    );
  });

  it('says when the next term starts, and goes to that week', async () => {
    const sessions = vi.fn(() => Promise.resolve({ timezone: 'UTC', data: [] }));
    const { fixture, el } = await render(sessions, {
      terms: [
        term({ id: 9, name: 'Later', starts_on: '2099-04-01', ends_on: '2099-06-30' }),
        term({ id: 8, name: 'Next', starts_on: '2099-01-08', ends_on: '2099-03-31' }),
      ],
    });
    const notice = el.querySelector<HTMLElement>('[data-testid="no-term"]')!;
    expect(textOf(notice)).toContain('calendar.beforeTerm');
    clickButton(notice, 'calendar.goToTerm');
    await settle(fixture);
    // 8 January 2099 is a Thursday.
    expect(sessions).toHaveBeenLastCalledWith('2099-01-05', '2099-01-11');
  });

  it('names the term that starts in the week on screen, not the one after it', async () => {
    const { el } = await render(
      vi.fn(() => Promise.resolve({ timezone: 'UTC', data: [] })),
      {
        terms: [
          term({ id: 9, name: 'Later', starts_on: '2099-04-01', ends_on: '2099-06-30' }),
          term({ id: 8, name: 'Now', starts_on: addDays(monday, 2), ends_on: '2099-03-31' }),
        ],
      },
    );
    const notice = el.querySelector<HTMLElement>('[data-testid="no-term"]')!;
    expect(textOf(notice)).toContain('calendar.beforeTerm');
    // Already in its week.
    expect(textOf(notice)).not.toContain('calendar.goToTerm');
  });

  it('shows the weekly classes dashed on days no term covers, and edits them', async () => {
    const { fixture, el, dialogs } = await render(
      vi.fn(() => Promise.resolve({ timezone: 'UTC', data: [] })),
      { terms: [] },
    );
    expect(el.querySelector('[data-testid="no-term"]')).not.toBeNull();
    expect(textOf(el)).not.toContain('calendar.empty');
    const planned = grid(el).querySelectorAll<HTMLButtonElement>('[data-testid="weekly-class"]');
    // Active classes only: Tuesday and Wednesday.
    expect(planned.length).toBe(2);
    expect(textOf(planned[0])).toContain('19:00–20:00');
    expect(textOf(planned[0])).toContain('Ana, Leo');
    planned[1].click();
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledWith(
      ClassDialogComponent,
      expect.objectContaining({ danceClass: expect.objectContaining({ id: 11 }) }),
      'lg',
    );
  });

  it('keeps inactive classes in a folded list', async () => {
    const { fixture, el, dialogs } = await render();
    const folded = el.querySelector<HTMLDetailsElement>('[data-testid="inactive-classes"]')!;
    expect(textOf(folded)).toContain('calendar.inactive');
    folded.querySelector<HTMLButtonElement>('[data-testid="weekly-class"]')!.click();
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledWith(
      ClassDialogComponent,
      expect.objectContaining({ danceClass: expect.objectContaining({ id: 12 }) }),
      'lg',
    );
    clickButton(el, 'Small room');
    await settle(fixture);
    expect(el.querySelector('[data-testid="inactive-classes"]')).toBeNull();
  });

  it('asks for disciplines and rooms before classes can be added', async () => {
    const { el } = await render(vi.fn(week), { rooms: [], disciplines: [], classes: [] });
    expect(textOf(el)).toContain('timetable.setupFirst');
    expect(el.querySelector<HTMLButtonElement>('app-page-header button:last-of-type')!.disabled);
    expect(grid(el).querySelector('h2 button')).toBeNull();
  });

  it('moves a week at a time and back to today', async () => {
    const sessions = vi.fn(week);
    const { fixture, el } = await render(sessions);
    clickButton(el, 'calendar.next');
    await settle(fixture);
    expect(sessions).toHaveBeenLastCalledWith(addDays(monday, 7), addDays(monday, 13));
    clickButton(el, 'calendar.previous');
    clickButton(el, 'calendar.previous');
    await settle(fixture);
    expect(sessions).toHaveBeenLastCalledWith(addDays(monday, -7), addDays(monday, -1));
    clickButton(el, 'calendar.today');
    await settle(fixture);
    expect(sessions).toHaveBeenLastCalledWith(monday, addDays(monday, 6));
  });

  it('picks a day on phones, and adds a class to it', async () => {
    const { fixture, el, dialogs } = await render();
    const strip = el.querySelectorAll<HTMLButtonElement>('.grid-cols-7 > button[role="tab"]');
    expect(strip.length).toBe(7);
    strip[3].click();
    await settle(fixture);
    expect(strip[3].getAttribute('aria-selected')).toBe('true');
    const phone = strip[3].parentElement!.parentElement!;
    phone.querySelector<HTMLButtonElement>('h2 + button')!.click();
    await settle(fixture);
    expect(dialogs.open).toHaveBeenCalledWith(
      ClassDialogComponent,
      expect.objectContaining({ defaults: { weekday: 4, room_id: undefined, from: monday } }),
      'lg',
    );
  });

  it('says when the week is empty', async () => {
    const { el } = await render(
      vi.fn(() => Promise.resolve({ timezone: 'UTC', data: [] })),
      { classes: [] },
    );
    expect(textOf(el)).toContain('calendar.empty');
  });

  it('offers to try again when the week or the setup could not be loaded', async () => {
    const sessions = vi.fn(week).mockRejectedValueOnce(new Error('offline'));
    const { el, fixture } = await render(sessions, {
      classes: vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]),
    });
    expect(textOf(el)).toContain('common.loadFailed');
    // A school that is set up is not told to create its rooms first.
    expect(textOf(el)).not.toContain('timetable.setupFirst');
    expect(textOf(el)).not.toContain('calendar.noClasses');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).not.toContain('common.loadFailed');
    expect(el.querySelector('app-session-block')).not.toBeNull();
  });

  it('shows the last week asked for, however late another arrives', async () => {
    const answers: ((v: unknown) => void)[] = [];
    const sessions = vi.fn(() => new Promise((r) => answers.push(r)));
    const { el, fixture } = await render(sessions as never);
    expect(textOf(el)).not.toContain('calendar.noClasses');
    el.querySelector<HTMLButtonElement>('[aria-label="calendar.next"]')!.click();
    await settle(fixture);
    answers[1]({ data: [calendarSession({ date: addDays(monday, 8) })] });
    answers[0](await week());
    await settle(fixture);
    expect(el.querySelector('app-session-block')).not.toBeNull();
  });

  it("shows the school's events on their days, in the room shown", async () => {
    events = {
      data: [
        schoolEvent({
          name: 'Social',
          room: { id: 4, name: 'Big room' },
          dates: [eventDate({ starts_on: addDays(monday, 4) })],
        }),
        schoolEvent({
          id: 8,
          name: 'Party',
          room: null,
          venue: 'Teatro',
          dates: [eventDate({ id: 2, starts_on: addDays(monday, 5) })],
        }),
      ],
    };
    const { fixture, el } = await render();
    const chips = () =>
      [...el.querySelectorAll('[data-testid="calendar-event"]')].map((c) =>
        textOf(c as HTMLElement),
      );
    expect(chips().join()).toContain('Social');
    expect(chips().join()).toContain('Party');
    const columns = grid(el).style.gridTemplateColumns.split(/ (?=minmax)/);
    expect(columns[4]).toMatch(/^minmax\(0(px)?, 1fr\)$/);
    clickButton(el, 'Small room');
    await settle(fixture);
    expect(chips()).toEqual([]);
  });

  it('keeps the week when events cannot be loaded, and counts them as something on', async () => {
    events = vi.fn().mockRejectedValue(new Error('offline'));
    const { el } = await render();
    expect(el.querySelector('[data-testid="calendar-event"]')).toBeNull();
    TestBed.resetTestingModule();
    events = { data: [schoolEvent({ dates: [eventDate({ starts_on: monday })] })] };
    const { el: alone } = await render(
      vi.fn(() => Promise.resolve({ timezone: 'UTC', data: [] })),
      { classes: [] },
    );
    expect(textOf(alone)).not.toContain('calendar.empty');
  });
});
