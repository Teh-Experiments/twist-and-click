import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { cancelledStatus, comingText } from '../../../../shared/sessions/session-status.utils';
import { UpcomingDay } from '../manager-home.service';

/** The next days on the manager's Today: one line per class, a holiday as one line. */
@Component({
  selector: 'app-next-days',
  imports: [UI, RouterLink],
  templateUrl: './next-days.component.html',
  styleUrl: './next-days.component.scss',
})
export class NextDaysComponent {
  readonly days = input.required<UpcomingDay[]>();

  protected readonly cancelled = cancelledStatus;
  protected readonly comingText = comingText;
  protected readonly countKey = countKey;
  protected readonly tint = disciplineTint;
}
