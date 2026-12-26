/** One rule a new password must follow. `key` names its text under auth.passwordRules. */
export interface PasswordRule {
  key: 'length' | 'lowercase' | 'uppercase' | 'number' | 'symbol';
  test: (value: string) => boolean;
}

/**
 * The same rules the API applies (Password::defaults() in AppServiceProvider):
 * 8 to 128 characters, lowercase and uppercase letters, a number and a symbol.
 * Letters and symbols follow Unicode, as Laravel does: "ñ" is a letter, a
 * space or "€" a symbol.
 */
export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    key: 'length',
    test: (v) => {
      const n = [...v].length;
      return n >= 8 && n <= 128;
    },
  },
  { key: 'lowercase', test: (v) => /\p{Ll}/u.test(v) },
  { key: 'uppercase', test: (v) => /\p{Lu}/u.test(v) },
  { key: 'number', test: (v) => /\p{N}/u.test(v) },
  { key: 'symbol', test: (v) => /[\p{Z}\p{S}\p{P}]/u.test(v) },
];

/** Keys of the rules the value does not follow yet. */
export function unmetPasswordRules(value: string): PasswordRule['key'][] {
  return PASSWORD_RULES.filter((r) => !r.test(value)).map((r) => r.key);
}
