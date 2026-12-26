import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { badgeLabel, DisciplineBadge } from './discipline-badges.utils';

/**
 * A student's disciplines as small round badges in their colours, with one
 * or two letters each and the name and levels in a tooltip (and for screen
 * readers), so three or four fit in a narrow column. Those from the term
 * before are faded. A dash when there are none.
 *
 * It sits above a row's full-size link, so the tooltips open on hover.
 */
@Component({
  selector: 'app-discipline-badges',
  imports: [HlmTooltip, TranslatePipe],
  host: { class: 'relative z-10 inline-flex items-center gap-1 align-middle' },
  templateUrl: './discipline-badges.component.html',
  styleUrl: './discipline-badges.component.scss',
})
export class DisciplineBadgesComponent {
  readonly badges = input.required<readonly DisciplineBadge[]>();

  protected readonly label = badgeLabel;
}
