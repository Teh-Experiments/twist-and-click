import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { NotifyService } from '../../core/notify.service';
import { addErrorPlace } from './error-places.utils';
import { provideTestApp } from '../../../testing/providers';
import {
  focusFirstError,
  sendForm,
  sendFormOrNotify,
  serverFieldErrors,
} from './form-errors.utils';

describe('form errors', () => {
  const invalid = (errors: Record<string, string[]>) =>
    new HttpErrorResponse({ status: 422, error: { message: 'Invalid', errors } });

  function setup() {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const f = TestBed.runInInjectionContext(() =>
      form(signal({ email: '', rows: [{ name: '' }] })),
    );
    addErrorPlace(f.email());
    return { f, translate: TestBed.inject(TranslateService) };
  }

  it('puts a 422 answer under the fields it names, nested ones too, and the rest apart', () => {
    const { f } = setup();
    addErrorPlace(f.rows[0].name());
    const outdated = expect.any(Function);
    const errors = serverFieldErrors(
      invalid({
        email: ['Taken'],
        'rows.0.name': ['Missing'],
        other: ['Not on the form'],
        twin: ['Not on the form'],
        empty: [],
      }),
      f,
    );
    expect(errors).toEqual({
      fields: [
        { fieldTree: f.email, kind: 'server', message: 'Taken', outdated },
        { fieldTree: f.rows[0].name, kind: 'server', message: 'Missing', outdated },
      ],
      rest: 'Not on the form',
    });
  });

  it('says for the whole form what a field has no place to show', async () => {
    const { f, translate } = setup();
    const refusal = () => Promise.reject(invalid({ 'rows.0.name': ['Missing'] }));
    const error = signal('');
    expect(await sendForm(f, error, translate, refusal)).toBeUndefined();
    expect(error()).toBe('Missing');
    const notify = { error: vi.fn(), errorText: vi.fn() };
    await sendFormOrNotify(f, notify as unknown as NotifyService, refusal);
    expect(notify.errorText).toHaveBeenCalledWith('Missing');
  });

  it('gives null for other errors', () => {
    const { f } = setup();
    expect(serverFieldErrors(new Error('x'), f)).toBeNull();
    expect(serverFieldErrors(new HttpErrorResponse({ status: 500 }), f)).toBeNull();
    expect(serverFieldErrors(invalid({ 'email.deep.path': ['x'] }), f)?.fields).toEqual([]);
    expect(serverFieldErrors(invalid({}), f)).toBeNull();
    expect(serverFieldErrors(new HttpErrorResponse({ status: 422, error: null }), f)).toBeNull();
  });

  it('sends a form, keeping field errors on the fields and the rest as one message', async () => {
    const { f, translate } = setup();
    const error = signal('old');
    expect(await sendForm(f, error, translate, async () => 'ok')).toBeUndefined();
    expect(error()).toBe('');
    const fieldErrors = await sendForm(f, error, translate, () =>
      Promise.reject(invalid({ email: ['Taken'] })),
    );
    expect(fieldErrors).toHaveLength(1);
    expect(error()).toBe('');
    expect(
      await sendForm(f, error, translate, () =>
        Promise.reject(new HttpErrorResponse({ status: 409, error: { message: 'Busy' } })),
      ),
    ).toBeUndefined();
    expect(error()).toBe('Busy');
  });

  it('can report the rest in a toast instead', async () => {
    const { f } = setup();
    const notify = { error: vi.fn() } as unknown as NotifyService;
    expect(await sendFormOrNotify(f, notify, async () => 'ok')).toBeUndefined();
    expect(
      await sendFormOrNotify(f, notify, () => Promise.reject(invalid({ email: ['x'] }))),
    ).toHaveLength(1);
    const failure = new Error('x');
    await sendFormOrNotify(f, notify, () => Promise.reject(failure));
    expect(notify.error).toHaveBeenCalledWith(failure);
  });

  it('does nothing when there is no error to go to', () => {
    const { f } = setup();
    const before = document.activeElement;
    focusFirstError(f);
    expect(document.activeElement).toBe(before);
  });
});
