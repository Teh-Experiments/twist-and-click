import { Component, input, output } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { EventConflict } from '../../../../../core/models/event.model';
import { FORM } from '../../../../../shared/form.imports';
import { UI } from '../../../../../shared/ui.imports';
import { DateForm } from '../event-form.utils';

/**
 * The dates of an event on its form: a row per date (day, optional last
 * day, times, a note, cancelled), with warnings about classes in the same
 * room or holidays under the dates they touch. Adding, repeating and taking
 * away dates is the page's.
 */
@Component({
  selector: 'app-event-dates-editor',
  imports: [UI, FORM],
  templateUrl: './event-dates-editor.component.html',
  styleUrl: './event-dates-editor.component.scss',
})
export class EventDatesEditorComponent {
  readonly dates = input.required<FieldTree<DateForm[]>>();
  readonly conflicts = input<EventConflict[]>([]);
  protected readonly warnings: Record<EventConflict['kind'], string> = {
    class: 'events.form.roomBusy',
    event: 'events.form.roomTaken',
    holiday: 'events.form.onHoliday',
  };
  readonly add = output<void>();
  readonly repeat = output<void>();
  readonly remove = output<number>();

  /** The warnings for the days a date covers. */
  protected warningsFor(d: DateForm): EventConflict[] {
    const last = d.ends_on || d.starts_on;
    return this.conflicts().filter((c) => c.date >= d.starts_on && c.date <= last);
  }
}
