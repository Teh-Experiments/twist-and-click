import { Component, computed, input } from '@angular/core';

/**
 * A style's levels as a small staircase: one step per level, each a little
 * taller, filled up to the one reached, which carries a mark on top (not in
 * the small one, for a line of text). Only a drawing: the text beside it says the level. Takes the colour of the
 * `.tint` it sits in. The small one is as wide as its steps, thin and of one
 * width, so a style with many levels never spills over the text beside it.
 */
@Component({
  selector: 'app-level-stairs',
  host: {
    class: 'flex items-end',
    '[class]': "small() ? 'h-6 shrink-0 gap-0.5' : 'h-14 w-full max-w-40 gap-1'",
    '[attr.data-small]': 'small() || null',
    'aria-hidden': 'true',
  },
  templateUrl: './level-stairs.component.html',
  styleUrl: './level-stairs.component.scss',
})
export class LevelStairsComponent {
  /** How many levels the style has. */
  readonly steps = input.required<number>();
  /** The level reached, from 1. */
  readonly reached = input.required<number>();
  /** A small one for a line of text: no mark on top. */
  readonly small = input(false);

  protected readonly bars = computed(() => {
    const count = Math.max(1, this.steps());
    return Array.from({ length: count }, (_, i) => ({
      // From a third of the height up to all of it.
      height: count === 1 ? 100 : 34 + (66 * i) / (count - 1),
      state: i + 1 < this.reached() ? 'done' : i + 1 === this.reached() ? 'here' : 'ahead',
    }));
  });
}
