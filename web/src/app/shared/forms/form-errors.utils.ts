import { HttpErrorResponse } from '@angular/common/http';
import { WritableSignal, untracked } from '@angular/core';
import { FieldState, FieldTree, ValidationError } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { NotifyService, errorMessage } from '../../core/notify.service';
import { keepFocus } from '../keep-focus.utils';
import { hasErrorPlace } from './error-places.utils';

interface ValidationErrorBody {
  errors?: Record<string, string[]>;
}

/** A refusal of the server, shown under a field. */
interface ServerError extends ValidationError.WithOptionalFieldTree {
  /** The form has changed since it was sent: the server may well say yes now. */
  outdated: () => boolean;
}

interface ServerErrors {
  /** For the submit action to return: each goes under its own field. */
  fields: ServerError[];
  /** What no field on the page can show. */
  rest: string;
}

/**
 * Laravel's 422 answer, sorted by where it can be read: under the field of
 * the same name ("email", or "rows.0.name" for nested ones) when that field
 * has an <app-field-error> on the page, and the rest as one message. Null
 * when the error is not a 422 or names no field.
 */
export function serverFieldErrors<T>(err: unknown, form: FieldTree<T>): ServerErrors | null {
  if (!(err instanceof HttpErrorResponse) || err.status !== 422) return null;
  const body = err.error as ValidationErrorBody | null;
  const fields: ServerErrors['fields'] = [];
  const rest = new Set<string>();
  const refused = untracked(() => form().value());
  const outdated = () => form().value() !== refused;
  for (const [path, [message]] of Object.entries(body?.errors ?? {})) {
    if (!message) continue;
    const field = fieldAt(form, path);
    if (field && hasErrorPlace(field()))
      fields.push({ fieldTree: field, kind: 'server', message, outdated });
    else rest.add(message);
  }
  return fields.length || rest.size ? { fields, rest: [...rest].join(' ') } : null;
}

/** Where Angular keeps what a submit action returned for a field. It has no public way to empty it. */
interface WithSubmissionErrors {
  submitState: { submissionErrors: WritableSignal<readonly ValidationError[]> };
}

/**
 * Takes the server's refusal off a field once anything in its form changes.
 * Angular only does when that same field does, and a form with an error is not
 * sent: "The room is taken" would stay, and stop the saving, after choosing
 * another day. <app-field-error> calls it in an effect.
 */
export function dropOutdatedError(state: FieldState<unknown>): void {
  if (state.errors().some((e) => (e as Partial<ServerError>).outdated?.())) {
    (state as unknown as WithSubmissionErrors).submitState.submissionErrors.set([]);
  }
}

/** The field at a dotted path ("rows.0.name"), or null if the form has none there. */
function fieldAt(form: unknown, path: string): FieldTree<unknown> | null {
  let node = form as Record<string, unknown> | undefined;
  for (const key of path.split('.')) {
    if (!node || typeof node !== 'function') return null;
    node = (node as unknown as Record<string, unknown>)[key] as Record<string, unknown> | undefined;
  }
  return typeof node === 'function' ? (node as unknown as FieldTree<unknown>) : null;
}

/**
 * Takes the person to the first field with an error, which can be off the
 * screen on a long form. Also for a form's `onInvalid`, when it is not sent.
 */
export function focusFirstError<T>(form: FieldTree<T>): void {
  const first = form().errorSummary()[0]?.fieldTree;
  if (!first) return;
  first().focusBoundControl({ preventScroll: true });
  // In the middle: a phone has bars at both ends of the screen.
  document.activeElement?.scrollIntoView({ block: 'center' });
}

/** The server's errors reach the fields once the submit action has returned them. */
function focusOnceShown<T>(form: FieldTree<T>): void {
  setTimeout(() => focusFirstError(form));
}

function toFields<T>(errors: ServerErrors | null, form: FieldTree<T>) {
  if (!errors?.fields.length) return undefined;
  focusOnceShown(form);
  return errors.fields;
}

/**
 * Runs a form's sending for a submit action: a 422 goes under the form's
 * fields that can show it, anything else into `error` as one message (cleared first).
 */
export async function sendForm<T>(
  form: FieldTree<T>,
  error: WritableSignal<string>,
  translate: TranslateService,
  send: () => Promise<unknown>,
): Promise<ValidationError.WithOptionalFieldTree[] | undefined> {
  error.set('');
  try {
    await keepFocus(send);
    return undefined;
  } catch (err) {
    const errors = serverFieldErrors(err, form);
    error.set(errors ? errors.rest : errorMessage(err, translate));
    return toFields(errors, form);
  }
}

/**
 * Like sendForm, for pages that report problems in a toast: a 422 goes
 * under the form's fields, anything else to `notify`.
 */
export async function sendFormOrNotify<T>(
  form: FieldTree<T>,
  notify: NotifyService,
  send: () => Promise<unknown>,
): Promise<ValidationError.WithOptionalFieldTree[] | undefined> {
  try {
    await keepFocus(send);
    return undefined;
  } catch (err) {
    const errors = serverFieldErrors(err, form);
    // The answer's own message is about its first error, which a field may show already.
    if (!errors) notify.error(err);
    else if (errors.rest) notify.errorText(errors.rest);
    return toFields(errors, form);
  }
}
