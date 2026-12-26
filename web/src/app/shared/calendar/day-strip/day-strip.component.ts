import { Component, input, model } from '@angular/core';
import { CalendarDay } from '../calendar.service';

/**
 * The calendars' strip of seven days on phones and tablets: weekday, day
 * number and a dot for each of the first three classes. A tap picks the day.
 */
@Component({
  selector: 'app-day-strip',
  templateUrl: './day-strip.component.html',
  styleUrl: './day-strip.component.scss',
  host: { class: 'mb-4 grid grid-cols-7 gap-1', role: 'tablist' },
})
export class DayStripComponent {
  readonly days = input.required<CalendarDay[]>();
  readonly today = input.required<string>();
  readonly selected = model.required<string>();
}
