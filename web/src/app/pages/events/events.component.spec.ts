import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { eventDate, eventsList, schoolEvent } from '../../../testing/events.fixtures';
import { studentUser } from '../../../testing/fixtures';
import { teacherUser } from '../../../testing/teacher.fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../testing/providers';
import { EventsApiService } from '../../core/events-api.service';
import { EventsList } from '../../core/models/event.model';
import { SessionService } from '../../core/session.service';
import { EventsComponent } from './events.component';

describe('EventsComponent', () => {
  async function render(list: EventsList | Error, user = studentUser) {
    const api = mockService(EventsApiService, {
      list: list instanceof Error ? vi.fn().mockRejectedValue(list) : list,
      seen: { seen_at: '2026-12-14T10:00:00Z' },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [EventsComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    TestBed.inject(SessionService).user.set(user);
    const fixture = TestBed.createComponent(EventsComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  const list = eventsList({
    data: [
      schoolEvent({ id: 1, name: 'Late social', next: eventDate({ starts_on: '2027-01-08' }) }),
      schoolEvent({ id: 2, name: 'Balboa workshop', kind: 'workshop', published_at: null }),
      schoolEvent({ id: 3, name: 'The Garden', kind: 'practice', dates: [], next: null }),
      schoolEvent({ id: 4, name: 'Christmas party', kind: 'party', past: true, next: null }),
    ],
    seen_at: '2026-11-01T00:00:00Z',
  });

  it('lists what is coming, then the dates to be announced, with the past folded', async () => {
    const { el, fixture } = await render(list);
    const sections = [...el.querySelectorAll('section')].map((s) => textOf(s));
    expect(sections[0]).toContain('events.upcoming');
    expect(sections[0].indexOf('Balboa workshop')).toBeLessThan(sections[0].indexOf('Late social'));
    expect(sections[1]).toContain('The Garden');
    expect(textOf(el)).not.toContain('Christmas party');
    clickButton(el, 'events.pastTitle');
    fixture.detectChanges();
    expect(textOf(el)).toContain('Christmas party');
    expect(el.querySelector('a[href="/student/events/1"]')).not.toBeNull();
  });

  it('says that nothing is coming when every event is over', async () => {
    const past = schoolEvent({ id: 4, name: 'Christmas party', past: true, next: null });
    const { el } = await render({ ...list, data: [past] });
    expect(textOf(el.querySelector<HTMLElement>('[data-testid="none-ahead"]')!)).toContain(
      'events.noneAhead',
    );
    expect(textOf(el)).toContain('events.pastTitle');
    TestBed.resetTestingModule();
    const { el: all } = await render(list);
    expect(all.querySelector('[data-testid="none-ahead"]')).toBeNull();
  });

  it('marks the new events and takes the dot off the menu', async () => {
    const { el, api } = await render(list);
    expect(api.seen).toHaveBeenCalled();
    const fresh = [...el.querySelectorAll('[data-testid="event-card"]')].filter((c) =>
      textOf(c as HTMLElement).includes('events.new'),
    );
    expect(fresh).toHaveLength(2);
  });

  it('does not mark them seen when nothing is new', async () => {
    const { api } = await render({ ...list, seen_at: '2027-01-01T00:00:00Z' });
    expect(api.seen).not.toHaveBeenCalled();
  });

  it('keeps the kind and the past events in the address', async () => {
    const { el, fixture } = await render(list);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentRef.setInput('kind', 'party');
    fixture.componentRef.setInput('past', '1');
    fixture.detectChanges();
    expect(textOf(el)).toContain('Christmas party');
    expect(textOf(el)).not.toContain('Late social');
    const wrote = (queryParams: object) =>
      expect(navigate).toHaveBeenLastCalledWith([], {
        queryParams,
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    clickButton(el, 'events.pastTitle');
    wrote({ kind: 'party', past: null });
    clickButton(el, 'events.kinds.party');
    wrote({ kind: null, past: null });
    fixture.componentRef.setInput('kind', 'nonsense');
    fixture.detectChanges();
    expect(textOf(el)).toContain('Late social');
  });

  it('filters by kind', async () => {
    const { el, fixture } = await render(list);
    clickButton(el, 'events.kinds.practice');
    fixture.detectChanges();
    expect(textOf(el)).toContain('The Garden');
    expect(textOf(el)).not.toContain('Late social');
    clickButton(el, 'events.kinds.practice');
    fixture.detectChanges();
    expect(textOf(el)).toContain('Late social');
  });

  it('links teachers to their own pages, without chips for a single kind', async () => {
    const { el } = await render(eventsList(), teacherUser);
    expect(el.querySelector('a[href="/teacher/events/7"]')).not.toBeNull();
    expect(el.querySelector('[role="group"]')).toBeNull();
  });

  it('says when there is nothing yet', async () => {
    const { el } = await render(eventsList({ data: [] }));
    expect(textOf(el)).toContain('events.none');
  });

  it('reports a failure to load', async () => {
    const { el } = await render(new Error('offline'));
    expect(textOf(el)).toContain('common.loadFailed');
  });
});
