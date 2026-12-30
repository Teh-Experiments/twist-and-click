import { TestBed } from '@angular/core/testing';
import { eventDate, schoolEvent } from '../../../../../../testing/events.fixtures';
import { provideTestApp, textOf } from '../../../../../../testing/providers';
import { EventOccurrence } from '../../../../../shared/events/event-dates.utils';
import { AgendaEventsComponent } from './agenda-events.component';

describe('AgendaEventsComponent', () => {
  function render(items: EventOccurrence[]) {
    TestBed.configureTestingModule({
      imports: [AgendaEventsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(AgendaEventsComponent);
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();
    return [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-testid="agenda-event"]',
      ),
    ];
  }

  it('shows each event of the day with its time and place, linking to it', () => {
    const e = schoolEvent();
    const [a, b, c] = render([
      { event: e, date: eventDate() },
      {
        event: schoolEvent({ id: 8, room: null, venue: 'Teatro' }),
        date: eventDate({ id: 2, ends_at: null }),
      },
      {
        event: schoolEvent({ id: 9, room: null, kind: 'talk' }),
        date: eventDate({ id: 3, starts_at: null, cancelled: true }),
      },
    ]);
    expect(textOf(a)).toContain('20:00–22:30 · Main room');
    expect(a.getAttribute('href')).toBe('/student/events/7');
    expect(textOf(b)).toContain('20:00 · Teatro');
    expect(textOf(c)).toContain('events.kinds.talk');
    expect(textOf(c)).toContain('events.cancelled');
  });
});
