import { Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { Tone, STRONG } from '../tone.utils';

/** What to show when a list is empty: a big icon on coloured shapes, a sentence, and the next step if any. */
@Component({
  selector: 'app-empty',
  imports: [NgIcon],
  host: {
    class:
      'bg-card flex flex-col items-center justify-center gap-3 rounded-card border-[1.5px] px-6 py-10 text-center',
  },
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.scss',
})
export class EmptyStateComponent {
  readonly icon = input('iconoirCalendar');
  readonly title = input.required<string>();
  readonly text = input<string | null>();
  readonly tone = input<Tone>('brand');

  protected readonly strong = STRONG;
}
