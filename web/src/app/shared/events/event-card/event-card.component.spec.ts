import { TestBed } from '@angular/core/testing';
import { eventDate, schoolEvent } from '../../../../testing/events.fixtures';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { SchoolEvent } from '../../../core/models/event.model';
import { EventCardComponent } from './event-card.component';

describe('EventCardComponent', () => {
  function render(event: SchoolEvent, inputs: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({
      imports: [EventCardComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(EventCardComponent);
    fixture.componentRef.setInput('event', event);
    fixture.componentRef.setInput('today', '2026-12-14');
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the kind, name, next date, how many more and the room, linking to the event', () => {
    const dates = [eventDate({ id: 1 }), eventDate({ id: 2, starts_on: '2027-01-15' })];
    const el = render(schoolEvent({ dates, next: dates[0] }), {
      link: '/student/events/7',
      fresh: true,
    });
    const text = textOf(el);
    expect(text).toContain('events.kinds.social');
    expect(text).toContain('events.new');
    expect(text).toContain('Friday social');
    expect(text).toContain('Dance till late');
    expect(text).toContain('events.moreDates');
    expect(text).toContain('Main room');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/student/events/7');
  });

  it('shows the last date of a past event and the venue elsewhere', () => {
    const dates = [
      eventDate({ id: 1, starts_on: '2026-11-01' }),
      eventDate({ id: 2, starts_on: '2026-11-08' }),
    ];
    const el = render(
      schoolEvent({ dates, next: null, past: true, room: null, venue: 'Teatro', tagline: null }),
      { link: '/x' },
    );
    expect(textOf(el)).toContain('Teatro');
    expect(el.querySelector('a')!.className).toContain('opacity-70');
    expect(textOf(el)).not.toContain('events.moreDates');
  });

  it('marks a cancelled event, and a draft for managers', () => {
    let el = render(schoolEvent({ state: 'cancelled' }));
    expect(textOf(el)).toContain('events.cancelled');
    expect(el.querySelector('h3')!.className).toContain('line-through');
    TestBed.resetTestingModule();
    el = render(schoolEvent({ state: 'draft' }), { showState: true });
    expect(textOf(el)).toContain('events.states.draft');
  });

  it('says the dates are to be announced, without a link in a preview', () => {
    const el = render(schoolEvent({ dates: [], next: null }));
    expect(textOf(el)).toContain('events.tba');
    expect(el.querySelector('a')).toBeNull();
    expect(el.querySelector('[data-testid="event-card"]')!.className).toContain('border-dashed');
  });

  it('shows the first date of an event whose dates are all cancelled', () => {
    const el = render(schoolEvent({ next: null, dates: [eventDate({ cancelled: true })] }));
    expect(textOf(el)).not.toContain('events.tba');
  });
});
