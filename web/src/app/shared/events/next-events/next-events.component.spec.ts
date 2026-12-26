import { TestBed } from '@angular/core/testing';
import { eventDate, schoolEvent } from '../../../../testing/events.fixtures';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { SchoolEvent } from '../../../core/models/event.model';
import { NextEventsComponent } from './next-events.component';

describe('NextEventsComponent', () => {
  function render(events: SchoolEvent[]) {
    TestBed.configureTestingModule({
      imports: [NextEventsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(NextEventsComponent);
    fixture.componentRef.setInput('events', events);
    fixture.componentRef.setInput('today', '2026-12-18');
    fixture.componentRef.setInput('link', '/student/events');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('lists the next dates with their time and place, each a link', () => {
    const el = render([
      schoolEvent(),
      schoolEvent({
        id: 8,
        name: 'Balboa workshop',
        room: null,
        venue: 'Teatro',
        dates: [eventDate({ id: 2, starts_on: '2026-12-20', starts_at: null })],
      }),
      schoolEvent({
        id: 9,
        name: 'Talk',
        room: null,
        dates: [eventDate({ id: 3, starts_on: '2026-12-22', starts_at: null })],
      }),
    ]);
    const items = [...el.querySelectorAll('li')].map((li) => textOf(li).trim());
    expect(items[0]).toContain('Friday social');
    expect(items[0]).toContain('20:00 · Main room');
    expect(items[1]).toContain('Teatro');
    expect(items[1]).not.toContain('·');
    expect(items[2]).toContain('diciembre');
    expect(el.querySelector('li a')!.getAttribute('href')).toBe('/student/events/7');
    expect(textOf(el)).toContain('events.seeAll');
  });

  it('draws nothing when no event is coming', () => {
    const el = render([schoolEvent({ dates: [eventDate({ starts_on: '2027-03-01' })] })]);
    expect(el.querySelector('[data-testid="next-events"]')).toBeNull();
  });
});
