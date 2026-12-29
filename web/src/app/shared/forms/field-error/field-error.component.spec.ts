import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  FormField,
  email,
  form,
  max,
  min,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { longText } from '../long-text.validators';
import { strongPassword } from '../password.validators';
import { sendForm } from '../form-errors.utils';
import { FieldErrorComponent } from './field-error.component';

@Component({
  imports: [FieldErrorComponent, FormField, HlmFieldImports, HlmInputImports],
  template: `
    <div hlmField>
      <input hlmInput [formField]="f.email" />
      <app-field-error id="email" [field]="f.email" />
    </div>
    <app-field-error id="password" [field]="f.password" />
    <app-field-error id="age" [field]="f.age" />
    <app-field-error id="seats" [field]="f.seats" />
    <app-field-error id="note" [field]="f.note" />
  `,
})
class HostComponent {
  readonly model = signal({ email: '', password: 'weak', age: 3, seats: 5, note: 'ok' });
  readonly f = form(this.model, (p) => {
    required(p.email);
    email(p.email);
    strongPassword(p.password);
    min(p.seats, 10);
    max(p.seats, 500);
    longText(p.note, 5);
    validate(p.age, ({ value }) => (value() < 18 ? { kind: 'tooYoung' } : undefined));
  });
}

describe('FieldErrorComponent', () => {
  function render() {
    TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const text = (id: string) => textOf(el.querySelector<HTMLElement>('#' + id)!).trim();
    return { fixture, host: fixture.componentInstance, text };
  }

  it('waits until the field was left or the form sent', () => {
    const { fixture, host, text } = render();
    expect(text('email')).toBe('');
    host.f.email().markAsTouched();
    fixture.detectChanges();
    expect(text('email')).toBe('validation.required');
    host.f.email().value.set('nope');
    fixture.detectChanges();
    expect(text('email')).toBe('validation.email');
  });

  it('is what the input is described by, while there is an error', () => {
    const { fixture, host } = render();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input')!;
    const described = () => {
      fixture.detectChanges();
      TestBed.tick();
      fixture.detectChanges();
      return input.getAttribute('aria-describedby');
    };
    expect(described()).toBeNull();
    host.f.email().markAsTouched();
    const id = described();
    expect(id).toMatch(/^field-error-\d+$/);
    expect(textOf(el.querySelector<HTMLElement>('#' + id)!).trim()).toBe('validation.required');
    host.f.email().value.set('ana@example.com');
    expect(described()).toBeNull();
  });

  it('leaves password rules to their own list, and has a fallback text', () => {
    const { fixture, host, text } = render();
    host.f.password().markAsTouched();
    host.f.age().markAsTouched();
    fixture.detectChanges();
    expect(text('password')).toBe('');
    expect(text('age')).toBe('validation.invalid');
  });

  it('says the lowest and the highest number allowed', () => {
    const { host, fixture, text } = render();
    const said = vi.spyOn(TestBed.inject(TranslateService), 'getParsedResult');
    host.f.seats().markAsTouched();
    fixture.detectChanges();
    expect(text('seats')).toBe('validation.min');
    host.f.seats().value.set(900);
    fixture.detectChanges();
    expect(text('seats')).toBe('validation.max');
    expect(said.mock.calls.map((call) => call[1])).toEqual([{ limit: 10 }, { limit: 500 }]);
  });

  it('says how many letters a long text takes', () => {
    const { host, fixture, text } = render();
    const said = vi.spyOn(TestBed.inject(TranslateService), 'getParsedResult');
    host.f.note().value.set('too long');
    host.f.note().markAsTouched();
    fixture.detectChanges();
    expect(text('note')).toBe('validation.tooLong');
    expect(said.mock.calls.map((call) => call[1])).toEqual([{ limit: 5 }]);
  });

  it("shows the server's own words", async () => {
    const { fixture, host, text } = render();
    host.model.set({
      email: 'ana@example.com',
      password: 'Strong-pass-1',
      age: 20,
      seats: 20,
      note: '',
    });
    await submit(host.f, async (f) => [{ fieldTree: f.email, kind: 'server', message: 'Taken' }]);
    fixture.detectChanges();
    expect(text('email')).toBe('Taken');
  });

  it("takes the server's words off when another field changes, so the form can be sent again", async () => {
    const { fixture, host, text } = render();
    host.model.set({
      email: 'ana@example.com',
      password: 'Strong-pass-1',
      age: 20,
      seats: 20,
      note: '',
    });
    const refusal = new HttpErrorResponse({ status: 422, error: { errors: { email: ['Taken'] } } });
    const send = vi.fn().mockRejectedValueOnce(refusal).mockResolvedValue('ok');
    const sendIt = () =>
      submit(host.f, (f) =>
        sendForm(f, signal(''), TestBed.inject(TranslateService), () => send()),
      );
    await sendIt();
    fixture.detectChanges();
    expect(text('email')).toBe('Taken');
    expect(host.f().valid()).toBe(false);
    host.f.age().value.set(30);
    fixture.detectChanges();
    expect(text('email')).toBe('');
    expect(await sendIt()).toBe(true);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
