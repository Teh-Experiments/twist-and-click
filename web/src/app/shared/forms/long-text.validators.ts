import { SchemaPath, ValidationError, validate } from '@angular/forms/signals';
import { letterCount } from './letters.utils';

/** A text over its limit, with the limit for the error that says so. */
export interface TooLongError extends ValidationError {
  readonly kind: 'tooLong';
  readonly limit: number;
}

/**
 * The most letters a long text takes. Unlike maxLength(), it puts no
 * maxlength on the textarea: with one, the browser cuts what is pasted
 * without a word, and the end of the text is lost. Goes with <app-letter-count>.
 */
export function longText(path: SchemaPath<string>, limit: number): void {
  validate(path, ({ value }): TooLongError | null =>
    letterCount(value()) > limit ? { kind: 'tooLong', limit } : null,
  );
}
