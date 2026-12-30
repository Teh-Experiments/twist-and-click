import { Component, computed, inject, input, output } from '@angular/core';
import { SchoolClockService } from '../../../core/school-clock.service';
import { StudentSession } from '../../../core/school.model';
import { UI } from '../../../shared/ui.imports';
import { countKey } from '../../../shared/labels.utils';
import { choiceFor, keptBecause } from './session-choice.utils';

/**
 * One date of a class for the student, at the end of its row: cancelled, on
 * a pause, an open spot they took or the notice they gave, with the one
 * button that fits ("I can't come", withdraw, give the spot back).
 */
@Component({
  selector: 'app-session-actions',
  imports: [UI],
  host: { class: 'flex flex-wrap items-center gap-2' },
  templateUrl: './session-actions.component.html',
  styleUrl: './session-actions.component.scss',
})
export class SessionActionsComponent {
  protected readonly countKey = countKey;
  protected readonly keptBecause = keptBecause;
  readonly session = input.required<StudentSession>();
  readonly busy = input(false);
  /** The school's maximum absences per term, to explain a date without a button. */
  readonly absenceMax = input<number | null>(null);
  /** Only the status: the buttons for this date are elsewhere on the screen. */
  readonly readonly = input(false);
  readonly report = output<void>();
  readonly withdraw = output<void>();
  readonly release = output<void>();

  private readonly now = inject(SchoolClockService).now;
  protected readonly choice = computed(() =>
    this.readonly() ? null : choiceFor(this.session(), this.now()),
  );
}
