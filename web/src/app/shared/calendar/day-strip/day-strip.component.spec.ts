import { Component, signal } from '@angular/core';
import { renderHost } from '../../../../testing/providers';
import { CalendarDay } from '../calendar.service';
import { DayStripComponent } from './day-strip.component';

function day(date: string, sessions: number): CalendarDay {
  return {
    date,
    weekday: 1,
    weekdayLabel: 'Mon',
    day: date.slice(8),
    label: date,
    holiday: null,
    sessions: Array.from({ length: sessions }, (_, i) => ({ id: i }) as CalendarDay['sessions'][0]),
    inTerm: true,
    planned: [],
  };
}

@Component({
  imports: [DayStripComponent],
  template: `<app-day-strip [days]="days" today="2026-12-21" [(selected)]="selected" />`,
})
class Host {
  days = [day('2026-12-21', 5), day('2026-12-22', 0)];
  selected = signal('2026-12-21');
}

describe('DayStripComponent', () => {
  it('marks the chosen day, shows up to three dots and picks a day on tap', () => {
    const { el, host, fixture } = renderHost(Host);
    const [first, second] = el.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(first.getAttribute('aria-selected')).toBe('true');
    expect(first.querySelectorAll('.rounded-full').length).toBe(3);
    expect(second.className).toContain('bg-card');

    second.click();
    fixture.detectChanges();
    expect(host.selected()).toBe('2026-12-22');
    expect(second.getAttribute('aria-selected')).toBe('true');
    expect(first.className).toContain('border-primary/40');
  });
});
