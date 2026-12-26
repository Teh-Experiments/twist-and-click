import { Component, input, linkedSignal } from '@angular/core';
import { UI } from '../../../../../shared/ui.imports';

/**
 * A step of the guide to change terms: its number, or a tick once it is done,
 * and its content. A step that is done folds to a line saying how it went;
 * any step opens and folds by its heading.
 */
@Component({
  selector: 'app-change-step',
  imports: [UI],
  host: { class: 'block' },
  templateUrl: './change-step.component.html',
  styleUrl: './change-step.component.scss',
})
export class ChangeStepComponent {
  readonly number = input.required<number>();
  readonly heading = input.required<string>();
  readonly done = input(false);
  /** How it went, under the heading of a step that is done. */
  readonly summary = input('');

  /** Leave it as it is when it becomes done, for a step the manager may still be working in. */
  readonly keepOpen = input(false);

  protected readonly open = linkedSignal<boolean, boolean>({
    source: () => !this.done(),
    computation: (todo, before) => (before && this.keepOpen() ? before.value || todo : todo),
  });
}
