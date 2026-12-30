import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { LanguageService } from '../../../core/language.service';
import { BadgeBoard, BadgeState } from '../../../core/models/achievements.model';
import { formatDate } from '../../dates.utils';
import { MeterComponent } from '../../ui/meter/meter.component';
import { BadgeComponent } from '../badge/badge.component';
import { Medal, medalOf, schoolMedal } from '../badge.utils';
import { countKey } from '../../labels.utils';

/** The most badges a student can show first on their profile. */
export const MAX_PINNED = 5;

interface Row {
  badge: BadgeState;
  medal: Medal;
  /** For a badge in steps: each step and whether it is reached. */
  steps: { n: number; done: boolean }[];
  when: string;
}

/**
 * All of a student's badges, family by family: the ones earned with their
 * dates, the next step of each with how far it is, the ones still to earn,
 * the school's own, and how many surprises are left. With `canPin`, the
 * student chooses up to five to show first on their profile; a pinned one
 * stands out with a tinted row, a bar on its edge and a "Pinned" tag. With `wide`,
 * the families run in two columns from 1280 px, for a page's full width.
 */
@Component({
  selector: 'app-badge-wall',
  imports: [
    NgTemplateOutlet,
    NgIcon,
    TranslatePipe,
    HlmButton,
    HlmTooltip,
    BadgeComponent,
    MeterComponent,
  ],
  host: { '[class]': "wide() ? 'block xl:columns-2 xl:gap-x-6' : 'block'" },
  templateUrl: './badge-wall.component.html',
  styleUrl: './badge-wall.component.scss',
})
export class BadgeWallComponent {
  protected readonly countKey = countKey;
  private readonly language = inject(LanguageService);

  readonly board = input.required<BadgeBoard>();
  readonly canPin = input(false);
  readonly wide = input(false);
  /** The badge to pin or unpin: its key, or "school:<award id>". */
  readonly pin = output<string>();

  private readonly day = (iso: string | null) =>
    iso
      ? formatDate(iso, this.language.current(), {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '';

  protected readonly families = computed(() => {
    const board = this.board();
    return board.families
      .map((family) => ({
        family,
        rows: board.badges
          .filter((b) => b.family === family)
          .map((badge): Row => {
            const medal = medalOf(badge);
            const reached = new Set(badge.earned.map((e) => e.step));
            return {
              badge,
              medal,
              steps: badge.steps.map((n) => ({ n, done: reached.has(n) })),
              when: this.day(medal.on),
            };
          }),
      }))
      .filter((f) => f.rows.length);
  });
  protected readonly school = computed(() =>
    this.board().school.map((award) => ({
      award,
      medal: schoolMedal(award),
      when: this.day(award.awarded_on),
    })),
  );
  protected readonly pinned = computed(() => new Set(this.board().pinned));
  protected readonly full = computed(() => this.board().pinned.length >= MAX_PINNED);

  /** A pinned badge's row is tinted, with a bar in the school's colour on its edge. */
  protected rowClass(ref: string): string {
    return this.canPin() && this.pinned().has(ref)
      ? 'bg-brand-soft/60 shadow-[inset_4px_0_0_var(--color-primary)]'
      : '';
  }
}
