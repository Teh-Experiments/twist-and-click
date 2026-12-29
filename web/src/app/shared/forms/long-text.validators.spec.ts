import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { longText } from './long-text.validators';

describe('longText', () => {
  it('refuses a text over its limit, says which, and never cuts it', () => {
    const model = signal({ note: 'hello' });
    const f = TestBed.runInInjectionContext(() => form(model, (p) => longText(p.note, 5)));
    expect(f.note().valid()).toBe(true);
    // An emoji is one letter, as for the API.
    f.note().value.set('hey 💃');
    expect(f.note().valid()).toBe(true);
    f.note().value.set('hello!');
    expect(f.note().errors()[0]).toMatchObject({ kind: 'tooLong', limit: 5 });
    expect(model().note).toBe('hello!');
    // The browser is told of no limit, or it would cut what is pasted.
    expect(f.note().maxLength?.()).toBeUndefined();
  });
});
