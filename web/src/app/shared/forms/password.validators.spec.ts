import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { matchingPassword, strongPassword } from './password.validators';

describe('password validators', () => {
  function passwords(password: string, repeat: string) {
    return TestBed.runInInjectionContext(() =>
      form(signal({ password, repeat }), (p) => {
        strongPassword(p.password);
        matchingPassword(p.repeat, p.password);
      }),
    );
  }

  it('lists the rules a weak password misses', () => {
    const f = passwords('weak', '');
    expect(f.password().errors()).toEqual([
      expect.objectContaining({ kind: 'weakPassword', message: 'length,uppercase,number,symbol' }),
    ]);
    f.password().value.set('Strong-pass-1');
    expect(f.password().errors()).toEqual([]);
  });

  it('asks the repeated password to match, once it is typed', () => {
    const f = passwords('Strong-pass-1', '');
    expect(f.repeat().errors()).toEqual([]);
    f.repeat().value.set('Strong-pass-2');
    expect(f.repeat().errors()).toEqual([expect.objectContaining({ kind: 'passwordMismatch' })]);
    f.repeat().value.set('Strong-pass-1');
    expect(f.repeat().errors()).toEqual([]);
  });
});
