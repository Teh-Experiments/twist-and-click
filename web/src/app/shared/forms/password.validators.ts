import { SchemaPath, validate } from '@angular/forms/signals';
import { unmetPasswordRules } from '../password.utils';

/**
 * A new password must follow every rule of PASSWORD_RULES. The error lists
 * the unmet rule keys in its message (comma separated); the page shows them
 * with <app-password-rules>.
 */
export function strongPassword(path: SchemaPath<string>): void {
  validate(path, ({ value }) => {
    const unmet = unmetPasswordRules(value());
    return unmet.length ? { kind: 'weakPassword', message: unmet.join(',') } : undefined;
  });
}

/** The repeated password must match the new one, once it is filled in. */
export function matchingPassword(repeat: SchemaPath<string>, password: SchemaPath<string>): void {
  validate(repeat, ({ value, valueOf }) =>
    value() && value() !== valueOf(password) ? { kind: 'passwordMismatch' } : undefined,
  );
}
