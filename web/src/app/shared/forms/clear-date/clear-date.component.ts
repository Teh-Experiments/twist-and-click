import { Component, computed, input } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';

/**
 * A button that empties an optional date or time input, beside it. It shows
 * only while there is something to clear:
 *
 *   <div class="flex items-center gap-1">
 *     <input #day hlmInput type="date" [formField]="form.day" />
 *     <app-clear-date [field]="form.day" [target]="day" label="translation.key" />
 *   </div>
 */
@Component({
  selector: 'app-clear-date',
  // No box of its own, so a hidden button leaves no gap beside the input.
  host: { class: 'contents' },
  imports: [NgIcon, TranslatePipe, HlmButton, HlmTooltip],
  templateUrl: './clear-date.component.html',
  styleUrl: './clear-date.component.scss',
})
export class ClearDateComponent {
  readonly field = input.required<FieldTree<unknown>>();
  readonly target = input.required<HTMLInputElement>();
  /** The input's label (translation key), so the button says what it clears. */
  readonly label = input.required<string>();

  /** A half-typed date has no value yet, only an error. */
  protected readonly filled = computed(() => {
    const state = this.field()();
    return !!state.value() || state.errors().length > 0;
  });

  /** Goes through the input itself, which also drops the parts of a half-typed date. */
  protected clear(): void {
    const target = this.target();
    target.value = '';
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.focus();
  }
}
