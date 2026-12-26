import { Component, input, output } from '@angular/core';
import { SessionDetail } from '../../../../core/school.model';
import { UI } from '../../../../shared/ui.imports';
import { BalanceBarComponent } from '../../../../shared/ui/balance-bar/balance-bar.component';
import { MeterComponent } from '../../../../shared/ui/meter/meter.component';

/**
 * Before a class date: three figures (coming, the role balance, open spots or
 * why they are blocked) and the deadline for in-time notices.
 */
@Component({
  selector: 'app-session-figures',
  imports: [UI, BalanceBarComponent, MeterComponent],
  templateUrl: './session-figures.component.html',
  styleUrl: './session-figures.component.scss',
})
export class SessionFiguresComponent {
  readonly session = input.required<SessionDetail>();
  readonly coming = input.required<number>();
  readonly tint = input.required<string>();
  readonly spotsBlocked = input(false);
  readonly busy = input(false);
  /** The notice deadline, already formatted in the school's time zone. */
  readonly deadline = input('');

  /** Open spots again for this date. */
  readonly unblock = output<void>();
}
