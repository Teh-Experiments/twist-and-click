import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { provideTestApp } from '../../../../testing/providers';
import { ClearDateComponent } from './clear-date.component';

@Component({
  imports: [FormField, ClearDateComponent],
  template: `
    <input #day type="date" [formField]="form.day" />
    <app-clear-date [field]="form.day" [target]="day" label="enrolments.lastDay" />
  `,
})
class Host {
  readonly model = signal({ day: '2026-12-21' });
  readonly form = form(this.model);
}

function render() {
  TestBed.configureTestingModule({ imports: [Host], providers: [provideTestApp()] });
  const fixture = TestBed.createComponent(Host);
  document.body.append(fixture.nativeElement);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    input: el.querySelector('input')!,
    button: () => el.querySelector('button'),
  };
}

describe('ClearDateComponent', () => {
  it('empties the date, goes back to the input and hides', () => {
    const { fixture, input, button } = render();
    expect(button()!.getAttribute('aria-label')).toBe('common.clearField');
    button()!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.model().day).toBe('');
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
    expect(button()).toBeNull();
  });

  it('shows for a half-typed date, which has no value yet', () => {
    const { fixture, input, button } = render();
    fixture.componentInstance.model.set({ day: '' });
    fixture.detectChanges();
    expect(button()).toBeNull();

    let badInput = true;
    Object.defineProperty(input, 'validity', { get: () => ({ badInput }) });
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(button()).not.toBeNull();

    badInput = false;
    button()!.click();
    fixture.detectChanges();
    expect(button()).toBeNull();
  });
});
