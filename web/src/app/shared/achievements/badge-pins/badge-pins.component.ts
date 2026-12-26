import { Component, computed, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { BadgeBoard } from '../../../core/models/achievements.model';
import { BadgeComponent } from '../badge/badge.component';
import { MAX_PINNED } from '../badge-wall/badge-wall.component';
import { earnedMedals } from '../badge.utils';

/**
 * Above the student's badge wall: the badges they pinned to show first on
 * their profile, in a box of their own so they are easy to find, with how
 * many of the five they used and a button to take each one off. With none
 * pinned, it says how to pin one.
 */
@Component({
  selector: 'app-badge-pins',
  imports: [NgIcon, TranslatePipe, HlmTooltip, BadgeComponent],
  host: { class: 'block' },
  templateUrl: './badge-pins.component.html',
  styleUrl: './badge-pins.component.scss',
})
export class BadgePinsComponent {
  readonly board = input.required<BadgeBoard>();
  /** The badge to unpin: its key, or "school:<award id>". */
  readonly unpin = output<string>();

  protected readonly max = MAX_PINNED;
  /** The pinned badges in the order they were pinned. */
  protected readonly medals = computed(() => {
    const mine = earnedMedals(this.board());
    return this.board().pinned.flatMap((ref) => mine.find((m) => m.ref === ref) ?? []);
  });
}
