import { TestBed } from '@angular/core/testing';
import { eventDate, schoolEvent } from '../../../../../testing/events.fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { EventOccurrence } from '../../../../shared/events/event-dates.utils';
import { CalendarEventsComponent } from './calendar-events.component';

describe('CalendarEventsComponent', () => {
  function render(items: EventOccurrence[]) {
    TestBed.configureTestingModule({
      imports: [CalendarEventsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(CalendarEventsComponent);
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();
    return [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-testid="calendar-event"]',
      ),
    ];
  }

  it("shows the day's events with their time and place, linking to their page", () => {
    const [a, b, c] = render([
      { event: schoolEvent(), date: eventDate() },
      {
        event: schoolEvent({ id: 8, state: 'draft', room: null, venue: 'Teatro' }),
        date: eventDate({ id: 2, starts_at: null }),
      },
      { event: schoolEvent({ id: 9 }), date: eventDate({ id: 3, ends_at: null, cancelled: true }) },
    ]);
    expect(textOf(a)).toContain('20:00–22:30');
    expect(textOf(a)).toContain('Main room');
    expect(a.getAttribute('href')).toBe('/manager/events/7');
    expect(textOf(b)).toContain('events.allDay');
    expect(textOf(b)).toContain('Teatro · events.states.draft');
    expect(b.className).toContain('border-dashed');
    expect(c.className).toContain('opacity-60');
    expect(textOf(c)).not.toContain('–');
  });
});
