import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { STRONG, Tone } from '../tone.utils';

const SIZES = {
  sm: 'size-8 text-base',
  md: 'size-11 text-[1.35rem]',
  lg: 'size-14 text-[1.75rem]',
};

/** An icon on a round coloured fill, leading a row, a tile or an empty state. */
@Component({
  selector: 'app-icon-circle',
  imports: [NgIcon],
  host: {
    'aria-hidden': 'true',
    '[class]': 'classes()',
  },
  templateUrl: './icon-circle.component.html',
  styleUrl: './icon-circle.component.scss',
})
export class IconCircleComponent {
  readonly icon = input.required<string>();
  readonly tone = input<Tone>('brand');
  readonly size = input<keyof typeof SIZES>('md');

  protected readonly classes = computed(
    () =>
      `inline-flex shrink-0 items-center justify-center rounded-full ${SIZES[this.size()]} ${STRONG[this.tone()]}`,
  );
}
