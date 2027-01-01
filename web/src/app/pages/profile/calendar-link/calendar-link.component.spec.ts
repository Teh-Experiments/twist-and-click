import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { eventsList } from '../../../../testing/events.fixtures';
import { EventsApiService } from '../../../core/events-api.service';
import { SchoolEventsService } from '../../../core/school-events.service';
import { StudentApiService } from '../../../core/student-api.service';
import { TeacherApiService } from '../../../core/teacher-api.service';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../testing/providers';
import { CalendarLinkComponent } from './calendar-link.component';

describe('CalendarLinkComponent', () => {
  const url = 'https://school.test/api/calendar/abc.ics';

  async function render(
    link = vi.fn().mockResolvedValue({ url }),
    answers: unknown[] = [],
    list: StandIns<EventsApiService>['list'] = eventsList(),
  ) {
    const events = mockService(EventsApiService, { list });
    const api = mockService(StudentApiService, {
      calendarLink: link,
      resetCalendarLink: { url: 'https://school.test/api/calendar/new.ics' },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [CalendarLinkComponent],
      providers: [
        provideTestApp(),
        api.provider,
        events.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    const fixture = TestBed.createComponent(CalendarLinkComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  const shown = (el: HTMLElement) =>
    el.querySelector('[data-testid="calendar-url"]')?.textContent?.trim();

  it('shows the link and opens it in a calendar app', async () => {
    const { el } = await render();
    expect(shown(el)).toBe(url);
    expect(el.querySelector('a')!.getAttribute('href')).toBe(
      'webcal://school.test/api/calendar/abc.ics',
    );
    expect(el.querySelector('ol')).toBeNull();
  });

  it('says how to add it on Android, where the phone has no app to open the link', async () => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get');
    agent.mockReturnValue('Mozilla/5.0 (Linux; Android 16; Pixel 9) Chrome/143.0.0.0 Mobile');
    const { el } = await render();
    agent.mockRestore();
    expect(el.querySelector('[href^="webcal:"]')).toBeNull();
    expect(textOf(el)).toContain('calendarLink.android.why');
    expect([...el.querySelectorAll('ol li')].map((li) => li.textContent?.trim())).toEqual([
      'calendarLink.android.computer',
      'calendarLink.android.google',
      'calendarLink.android.paste',
      'calendarLink.android.sync',
    ]);
    expect(shown(el)).toBe(url);
    expect(textOf(el)).toContain('calendarLink.copy');
  });

  it('scrolls to itself when the link to the profile asks for it', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    await render();
    expect(scroll).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { fragment: 'calendar' } },
    });
    await render();
    expect(scroll).toHaveBeenCalled();
    scroll.mockRestore();
  });

  it("puts the school's events in it or leaves them out", async () => {
    const { fixture, el, notify } = await render();
    const save = vi
      .spyOn(TestBed.inject(SchoolEventsService), 'setCalendar')
      .mockResolvedValueOnce()
      .mockRejectedValueOnce(new Error('x'));
    const box = el.querySelector<HTMLButtonElement>('#calendar-events')!;
    box.click();
    await settle(fixture);
    expect(save).toHaveBeenCalledWith(false);
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    box.click();
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('copies the link', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { fixture, el, notify } = await render();
    clickButton(el, 'calendarLink.copy');
    await settle(fixture);
    expect(writeText).toHaveBeenCalledWith(url);
    expect(notify.success).toHaveBeenCalledWith('calendarLink.copied');

    writeText.mockRejectedValue(new Error('denied'));
    clickButton(el, 'calendarLink.copy');
    await settle(fixture);
    expect(notify.failed).toHaveBeenCalledWith('calendarLink.copyFailed');
  });

  it('replaces the link after asking', async () => {
    const { fixture, el, api, notify } = await render(undefined, [false, true]);
    clickButton(el, 'calendarLink.reset');
    await settle(fixture);
    expect(api.resetCalendarLink).not.toHaveBeenCalled();

    clickButton(el, 'calendarLink.reset');
    await settle(fixture);
    expect(api.resetCalendarLink).toHaveBeenCalled();
    expect(shown(el)).toBe('https://school.test/api/calendar/new.ics');
    expect(notify.success).toHaveBeenCalledWith('calendarLink.resetDone');
  });

  it('reports failures', async () => {
    const { fixture, el, api, notify } = await render(undefined, [true]);
    api.resetCalendarLink.mockRejectedValue(new Error('x'));
    clickButton(el, 'calendarLink.reset');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);
    TestBed.resetTestingModule();
    const failed = await render(vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(failed.el)).toContain('common.loadFailed');
    expect(shown(failed.el)).toBeUndefined();
  });

  it('gives a teacher the link of the classes they teach', async () => {
    const teacher = mockService(TeacherApiService, {
      calendarLink: { url: 'https://school.test/api/calendar/t.ics' },
      resetCalendarLink: { url: 'https://school.test/api/calendar/t2.ics' },
    });
    TestBed.configureTestingModule({
      imports: [CalendarLinkComponent],
      providers: [
        provideTestApp(),
        teacher.provider,
        mockNotify().provider,
        mockDialogs(true).provider,
      ],
    });
    const fixture = TestBed.createComponent(CalendarLinkComponent);
    fixture.componentRef.setInput('role', 'teacher');
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(shown(el)).toBe('https://school.test/api/calendar/t.ics');
    expect(el.textContent).toContain('calendarLink.helpTeacher');
    clickButton(el, 'calendarLink.reset');
    await settle(fixture);
    expect(shown(el)).toBe('https://school.test/api/calendar/t2.ics');
  });

  it('shows no switch for the events until it knows how it is', async () => {
    const list = vi
      .fn()
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue(eventsList({ calendar: false }));
    const { fixture, el } = await render(undefined, [], list);
    expect(shown(el)).toBe(url);
    expect(el.querySelector('#calendar-events')).toBeNull();
    expect(textOf(el)).toContain('calendarLink.eventsFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(el.querySelector('#calendar-events')!.getAttribute('aria-checked')).toBe('false');
  });
});
