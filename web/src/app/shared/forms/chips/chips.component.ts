import {
  booleanAttribute,
  Component,
  ElementRef,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { focusInside } from '../focus-inside.utils';

/** One choice in an <app-chips>: its text, or a translation key for it. */
export interface Chip<T> {
  value: T;
  label?: string;
  key?: string;
}

/**
 * A few choices in sight, any number of them: each one is a button that stays
 * pressed. With `none`, a first button says that no choice is a choice too, and
 * is the one pressed until another is. With `single`, one at most is pressed.
 *
 *   <p hlmFieldLabel id="days">Days</p>
 *   <app-chips aria-labelledby="days" [formField]="form.weekdays" [options]="days()" />
 */
@Component({
  selector: 'app-chips',
  imports: [HlmButton, TranslatePipe],
  host: {
    class: 'flex flex-wrap gap-2',
    role: 'group',
    '(focusout)': 'left($event)',
  },
  templateUrl: './chips.component.html',
  styleUrl: './chips.component.scss',
})
export class ChipsComponent<T = unknown> implements FormValueControl<T[]> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly options = input.required<readonly Chip<T>[]>();
  readonly value = model<T[]>([]);
  /** Translation key of the button for none of them, such as "No preference". */
  readonly none = input<string>();
  /** Pressing one lets go of the one before. */
  readonly single = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly touched = input(false);
  readonly touch = output<void>();

  /** For the form, which goes to the first field with an error. */
  focus(options?: FocusOptions): void {
    focusInside(this.host, options);
  }

  /** The chosen ones stay in the order of the options. */
  protected toggle(value: T): void {
    const was = this.value();
    const on = !was.includes(value);
    this.value.set(
      this.options()
        .map((o) => o.value)
        .filter((v) => (v === value ? on : !this.single() && was.includes(v))),
    );
  }

  /** Going from one chip to the next is still choosing. */
  protected left(event: FocusEvent): void {
    const group = event.currentTarget as HTMLElement;
    if (!group.contains(event.relatedTarget as Node | null)) this.touch.emit();
  }
}
