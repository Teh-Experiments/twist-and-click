import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  TemplateRef,
  computed,
  contentChild,
  inject,
  input,
  model,
} from '@angular/core';
import { SchoolClockService } from '../../../core/school-clock.service';
import { UI } from '../../ui.imports';
import { CalendarDay } from '../calendar.service';
import { DayStripComponent } from '../day-strip/day-strip.component';

/** What the templates of a week get: the day, and whether its column is narrow. */
interface DayContext {
  $implicit: CalendarDay;
  compact?: boolean;
}

/**
 * The days of a week, for the calendars of managers and teachers: the whole
 * week from 1024 px, where busy days get the room, and on phones one day at a
 * time under a strip of days. The page gives what goes on each day (`#items`)
 * and, if it has any, a button beside the day's name (`#action`). A day with
 * nothing on it says so once the week has loaded.
 */
@Component({
  selector: 'app-week-view',
  imports: [UI, NgTemplateOutlet, DayStripComponent],
  templateUrl: './week-view.component.html',
  styleUrl: './week-view.component.scss',
  host: { class: 'block' },
})
export class WeekViewComponent {
  protected readonly today = inject(SchoolClockService).today;

  readonly days = input.required<CalendarDay[]>();
  /** The day shown on phones. */
  readonly selected = model.required<string>();
  /** The week is still on its way, so its days are not taken for empty ones. */
  readonly waiting = input(false);
  /** Whether there is something else on a day, besides classes and holidays. */
  readonly alsoOn = input<(date: string) => boolean>(() => false);
  /** Says under the week that there is nothing in it at all. */
  readonly emptyNote = input(true);
  /** What it says then: managers are also told what to check. */
  readonly emptyText = input('calendar.empty');

  protected readonly items = contentChild.required<TemplateRef<DayContext>>('items');
  protected readonly action = contentChild<TemplateRef<DayContext>>('action');

  protected readonly selectedDay = computed(() =>
    this.days().find((d) => d.date === this.selected()),
  );

  /**
   * Days with nothing on them are about half as wide (never under 5.75rem, so
   * the day and its button still fit), which leaves the busy days room for
   * their class names at laptop widths.
   */
  protected readonly columns = computed(() =>
    this.days()
      .map((d) => (this.busy(d) ? 'minmax(0, 1fr)' : 'minmax(5.75rem, 0.5fr)'))
      .join(' '),
  );
  protected readonly empty = computed(() => this.days().every((d) => !this.busy(d)));

  protected busy(d: CalendarDay): boolean {
    return !!d.sessions.length || !!d.planned.length || !!d.holiday || this.alsoOn()(d.date);
  }
}
