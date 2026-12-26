import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CalendarSession } from '../../../core/school.model';
import { disciplineTint } from '../../discipline-colour.utils';
import { countKey } from '../../labels.utils';
import { UI } from '../../ui.imports';
import { comingText } from '../../sessions/session-status.utils';

/**
 * One dated class in the calendar: time, class, room and teacher, who is
 * coming, and warnings. A click opens the date; the pencil edits the weekly
 * class (for managers). In the narrow week columns (compact) the text uses the whole width:
 * the pencil only shows on hover or focus where there is a mouse, and long
 * names are hyphenated instead of broken anywhere.
 */
@Component({
  selector: 'app-session-block',
  imports: [UI, RouterLink],
  templateUrl: './session-block.component.html',
  styleUrl: './session-block.component.scss',
})
export class SessionBlockComponent {
  readonly session = input.required<CalendarSession>();
  /** Laid out for a narrow column of the week grid. */
  readonly compact = input(false);
  /** Where a click goes: the date's page under this path. */
  readonly link = input('/manager/sessions');
  /** Shows the pencil that edits the weekly class (managers). */
  readonly editable = input(true);
  /** The weekly class to edit. */
  readonly edit = output<number>();

  protected readonly tint = disciplineTint;
  protected readonly comingText = comingText;
  protected readonly countKey = countKey;
}
