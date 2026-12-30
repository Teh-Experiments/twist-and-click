import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { eventDate, schoolEvent } from '../../../../testing/events.fixtures';
import { studentUser } from '../../../../testing/fixtures';
import {
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { EventsApiService } from '../../../core/events-api.service';
import { SchoolEvent } from '../../../core/models/event.model';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SessionService } from '../../../core/session.service';
import { EventDetailComponent } from './event-detail.component';

describe('EventDetailComponent', () => {
  async function render(event: SchoolEvent | Error) {
    const api = mockService(EventsApiService, {
      get:
        event instanceof Error || event instanceof HttpErrorResponse
          ? vi.fn().mockRejectedValue(event)
          : { data: event },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [EventDetailComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    TestBed.inject(SessionService).user.set(studentUser);
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-14T12:00:00Z'));
    const fixture = TestBed.createComponent(EventDetailComponent);
    fixture.componentRef.setInput('id', '7');
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  const full = schoolEvent({
    room: null,
    venue: 'Teatro de ejemplo',
    address: 'Calle Zurita 20',
    price: '5 €',
    audience: 'Everyone',
    hosts: 'DJ Swing',
    description: 'Timetable at https://ex.am/t.pdf now',
    link: { url: 'https://tickets.example/x', label: 'tickets' },
    extra: { url: 'https://ex.am/t.pdf', label: 'Timetable' },
    poster_url: 'api/events/7/poster?v=a',
    dates: [
      eventDate({ id: 1, starts_on: '2026-12-04' }),
      eventDate({ id: 2, note: 'Guest DJ' }),
      eventDate({ id: 3, starts_on: '2027-01-15', cancelled: true }),
    ],
  });

  it('shows the event with its dates, place, price and links', async () => {
    const { el, api } = await render(full);
    expect(api.get).toHaveBeenCalledWith(7);
    const text = textOf(el);
    for (const part of [
      'Friday social',
      'Guest DJ',
      'events.cancelled',
      'Teatro de ejemplo',
      'Calle Zurita 20',
      '5 €',
      'Everyone',
      'DJ Swing',
      'events.link.tickets',
      'Timetable',
    ]) {
      expect(text).toContain(part);
    }
    expect(el.querySelector('[data-testid="event-link"]')!.getAttribute('href')).toBe(
      'https://tickets.example/x',
    );
    expect(el.querySelector('img')!.getAttribute('src')).toBe('api/events/7/poster?v=a');
    expect(el.querySelector('[data-testid="event-description"] a')!.getAttribute('href')).toBe(
      'https://ex.am/t.pdf',
    );
    expect(el.querySelector('a[href^="https://www.openstreetmap.org"]')).not.toBeNull();
    // The date already over goes last, under its own title.
    const rows = [...el.querySelectorAll('[data-testid=dates] li')];
    expect(rows.map((r) => r.classList.contains('opacity-60'))).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(textOf(rows[2] as HTMLElement)).toContain('events.pastDates');
  });

  it('downloads the dates as a calendar file', async () => {
    const { el } = await render(full);
    const create = vi.fn(() => 'blob:x');
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
    vi.useFakeTimers();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    [...el.querySelectorAll('button')]
      .find((b) => textOf(b).includes('events.addToCalendar'))!
      .click();
    expect(create).toHaveBeenCalled();
    expect((click.mock.instances[0] as unknown as HTMLAnchorElement).download).toBe(
      'Friday-social.ics',
    );
    // Kept a moment: some browsers read it only after the click is over.
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:x');
    vi.useRealTimers();
    vi.unstubAllGlobals();
    click.mockRestore();
  });

  it('hides the button and the calendar once the event is cancelled', async () => {
    const { el } = await render({ ...full, state: 'cancelled' });
    expect(textOf(el)).toContain('events.cancelledWhole');
    expect(el.querySelector('[data-testid="event-link"]')).toBeNull();
    expect(textOf(el)).not.toContain('events.addToCalendar');
  });

  it('says when it is over, and when the dates are to be announced', async () => {
    let { el } = await render(
      schoolEvent({ past: true, dates: [eventDate({ starts_on: '2026-11-01' })] }),
    );
    expect(textOf(el)).toContain('events.over');
    expect(textOf(el)).not.toContain('events.addToCalendar');
    TestBed.resetTestingModule();
    ({ el } = await render(schoolEvent({ dates: [], room: null, tagline: null })));
    expect(textOf(el)).toContain('events.tba');
    expect(textOf(el)).not.toContain('events.where');
  });

  it('says when the event is not there', async () => {
    const { el } = await render(new HttpErrorResponse({ status: 404 }));
    expect(textOf(el)).toContain('events.notFound');
    expect(textOf(el)).not.toContain('common.tryAgain');
  });

  it('offers to try again when it could not be loaded', async () => {
    const { el } = await render(new Error('offline'));
    expect(textOf(el)).toContain('common.loadFailed');
    expect(textOf(el)).not.toContain('events.notFound');
  });

  it('loads again when they come back, perhaps because of a notification', async () => {
    const { api, fixture } = await render(full);
    TestBed.inject(SchoolClockService).cameBack();
    await settle(fixture);
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});
