import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmBadge } from '@spartan-ng/helm/badge';

export type StatusTone = 'success' | 'warning' | 'danger' | 'muted' | 'accent';

const DEFAULT_ICONS: Record<StatusTone, string> = {
  success: 'iconoirCheckCircle',
  warning: 'iconoirWarningTriangle',
  danger: 'iconoirWarningCircle',
  muted: 'iconoirInfoCircle',
  accent: 'iconoirSparks',
};

/**
 * A status as a small pill on a pastel: mint = fine, peach = look at this, pink = a problem.
 * Always an icon plus words, so it never depends on colour alone.
 */
@Component({
  selector: 'app-status',
  imports: [HlmBadge, NgIcon],
  host: { class: 'inline-flex' },
  templateUrl: './status-badge.component.html',
  styleUrl: './status-badge.component.scss',
})
export class StatusBadgeComponent {
  readonly tone = input<StatusTone>('muted');
  readonly icon = input<string>();

  protected readonly iconName = computed(() => this.icon() ?? DEFAULT_ICONS[this.tone()]);
  protected readonly variant = computed(() => this.tone());
}
