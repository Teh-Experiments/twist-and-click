import { Component, computed, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { StudentBadgesService } from '../../../core/student-badges.service';
import { BadgeComponent } from '../badge/badge.component';
import { unseenMedals } from '../badge.utils';
import { countKey } from '../../labels.utils';

/** The most badges drawn at once; the rest are counted. */
const SHOWN = 6;

/**
 * One card for everything the student earned since they last looked: a
 * single badge shown big, or several together. It stays until they close
 * it. No sound, no confetti; a short pop that reduced-motion turns off.
 */
@Component({
  selector: 'app-badge-celebration',
  imports: [TranslatePipe, HlmButton, BadgeComponent],
  host: { class: 'block empty:hidden' },
  templateUrl: './celebration.component.html',
  styleUrl: './celebration.component.scss',
})
export class CelebrationComponent {
  protected readonly countKey = countKey;
  protected readonly badges = inject(StudentBadgesService);

  private readonly all = computed(() => {
    const board = this.badges.board();
    return board ? unseenMedals(board) : [];
  });
  /** The latest ones, when there are too many to draw (the first time, for instance). */
  protected readonly medals = computed(() => this.all().slice(-SHOWN).reverse());
  protected readonly count = computed(() => this.all().length);
  protected readonly more = computed(() => this.count() - this.medals().length);
}
