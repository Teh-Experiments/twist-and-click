import { Component, computed, effect, inject, input } from '@angular/core';
import {
  FieldTree,
  MaxValidationError,
  MinValidationError,
  ValidationError,
} from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { BrnFieldA11yService } from '@spartan-ng/brain/field';
import { addErrorPlace } from '../error-places.utils';
import { dropOutdatedError } from '../form-errors.utils';
import { TooLongError } from '../long-text.validators';

/** The translation key for each kind of error a field can have. */
const KEYS: Record<string, string> = {
  required: 'validation.required',
  email: 'validation.email',
  min: 'validation.min',
  max: 'validation.max',
  tooLong: 'validation.tooLong',
  passwordMismatch: 'auth.passwordMismatch',
  endsThatNight: 'validation.endsThatNight',
  order: 'validation.order',
  awayOrder: 'away.order',
  awayTooLong: 'away.tooLong',
};

/** The number a figure can't go under or over, for the text that says it. */
function limitOf(error: ValidationError): number | undefined {
  if (error instanceof MinValidationError) return error.min;
  if (error.kind === 'tooLong') return (error as TooLongError).limit;
  return error instanceof MaxValidationError ? error.max : undefined;
}

let nextId = 0;

/**
 * The first error of a field, under it, once the field has been left or the
 * form sent. An error from the server shows its own words. Password rules
 * are left to <app-password-rules>, which lists them. Inside an hlmField, the
 * input says the error as its description (aria-describedby).
 */
@Component({
  selector: 'app-field-error',
  // No box of its own, so an empty one adds no gap to the field.
  host: { class: 'contents' },
  imports: [TranslatePipe],
  templateUrl: './field-error.component.html',
  styleUrl: './field-error.component.scss',
})
export class FieldErrorComponent {
  readonly field = input.required<FieldTree<unknown>>();

  protected readonly errorId = `field-error-${nextId++}`;
  private readonly described = inject(BrnFieldA11yService, { optional: true });

  constructor() {
    effect((onCleanup) => onCleanup(addErrorPlace(this.field()())));
    effect(() => dropOutdatedError(this.field()()));
    effect((onCleanup) => {
      if (!this.error()) return;
      this.described?.registerError(this.errorId);
      onCleanup(() => this.described?.unregisterError(this.errorId));
    });
  }

  protected readonly error = computed(() => {
    const state = this.field()();
    const error = state.errors().find((e) => e.kind !== 'weakPassword');
    if (!error || (!state.touched() && error.kind !== 'server')) return null;
    return error.kind === 'server'
      ? { text: error.message ?? '' }
      : { key: KEYS[error.kind] ?? 'validation.invalid', params: { limit: limitOf(error) } };
  });
}
