import { Component, computed, input } from '@angular/core';
import { IconCircleComponent } from '../icon-circle/icon-circle.component';
import { SOFT, Tone } from '../tone.utils';

const SMALL = { box: 'gap-2.5 p-3.5 sm:p-4', label: 'text-[0.8rem] leading-snug' };
const LARGE = { box: 'gap-2 p-4', label: 'text-sm' };

/** `md` is for amounts of money, which are long. */
const SIZES = {
  sm: { ...SMALL, number: 'text-[1.75rem]' },
  md: { ...LARGE, number: 'text-[1.9rem] lg:text-[2.2rem]' },
  lg: { ...LARGE, number: 'text-[2.2rem]' },
};

/**
 * A figure that matters at a glance: a big number, what it counts and an icon,
 * on a pastel. What is written inside goes under it, in small letters.
 */
@Component({
  selector: 'app-number-tile',
  imports: [IconCircleComponent],
  host: { '[class]': 'classes()' },
  templateUrl: './number-tile.component.html',
  styleUrl: './number-tile.component.scss',
})
export class NumberTileComponent {
  readonly value = input<string | number | null>(null);
  /** A smaller part after the number, such as "/48". */
  readonly of = input<string | number | null>(null);
  readonly label = input.required<string>();
  readonly icon = input.required<string>();
  readonly tone = input<Tone>('brand');
  readonly size = input<keyof typeof SIZES>('sm');

  protected readonly look = computed(() => SIZES[this.size()]);
  protected readonly classes = computed(
    () => `flex min-w-0 flex-col rounded-card ${this.look().box} ${SOFT[this.tone()]}`,
  );
}
