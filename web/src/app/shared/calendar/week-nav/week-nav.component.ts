import { Component, output } from '@angular/core';
import { UI } from '../../ui.imports';

/** Previous week, back to this week, next week: the calendars' header buttons. */
@Component({
  selector: 'app-week-nav',
  imports: [UI],
  templateUrl: './week-nav.component.html',
  styleUrl: './week-nav.component.scss',
  host: { class: 'flex items-center gap-1' },
})
export class WeekNavComponent {
  /** Days to move by: -7 or 7. */
  readonly move = output<number>();
  readonly today = output<void>();
}
