import { Component, computed, inject, input } from '@angular/core';
import { BadgesApiService } from '../../../../../core/badges-api.service';
import { BadgeWallComponent } from '../../../../../shared/achievements/badge-wall/badge-wall.component';
import { boardOf } from '../../../../../shared/achievements/badge.utils';
import { GiveBadgeService } from '../../../../../shared/achievements/give-badge.service';
import { countKey } from '../../../../../shared/labels.utils';
import { loader } from '../../../../../shared/loader.utils';
import { UI } from '../../../../../shared/ui.imports';

/**
 * A student's badges, for managers: the same list the student sees (also
 * when the student chose to hide theirs), and a button to hand them one of
 * the school's own badges. Nothing when the school has achievements off.
 */
@Component({
  selector: 'app-student-badges',
  imports: [UI, BadgeWallComponent],
  host: { class: 'block empty:hidden' },
  templateUrl: './student-badges.component.html',
  styleUrl: './student-badges.component.scss',
})
export class StudentBadgesComponent {
  private readonly api = inject(BadgesApiService);
  private readonly badge = inject(GiveBadgeService);

  readonly studentId = input.required<number>();
  protected readonly countKey = countKey;
  protected readonly badges = loader(
    () => this.studentId(),
    (id) => this.api.ofStudent(id),
  );
  protected readonly board = computed(() => boardOf(this.badges.value() ?? null));

  /** Hand them one of the school's badges, with an optional note. */
  async award(): Promise<void> {
    if (await this.badge.give(this.studentId())) await this.badges.reload();
  }
}
