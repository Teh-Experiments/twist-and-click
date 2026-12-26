import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { Tone } from '../../ui/tone.utils';

/**
 * A badge as a hexagon crest: an icon on its family's colour, with the step
 * reached on a ribbon. A badge not earned yet is a pale crest; a surprise
 * one shows a question mark. Its name goes beside it, so the medal
 * itself is hidden from screen readers.
 */
@Component({
  selector: 'app-badge',
  imports: [NgIcon],
  host: {
    'aria-hidden': 'true',
    '[class]': 'classes()',
    '[attr.data-state]': 'state()',
  },
  templateUrl: './badge.component.html',
  styleUrl: './badge.component.scss',
})
export class BadgeComponent {
  readonly icon = input.required<string>();
  readonly tone = input<Tone>('brand');
  /** The number on the chip, such as "50" or "×3"; empty for none. */
  readonly chip = input('');
  readonly state = input<'earned' | 'locked' | 'secret'>('earned');
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  protected readonly shown = computed(() =>
    this.state() === 'secret' ? 'iconoirHelpCircle' : this.icon(),
  );
  protected readonly classes = computed(
    () => `medal medal-${this.size()} tone-${this.state() === 'earned' ? this.tone() : 'none'}`,
  );
}
