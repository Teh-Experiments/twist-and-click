import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { clickButton, findButton, renderHost } from '../../../../testing/providers';
import { ChipsComponent } from './chips.component';

@Component({
  imports: [ChipsComponent, FormField],
  template: `<app-chips
      aria-label="Days"
      [formField]="form"
      [options]="options"
      [none]="none()"
      [single]="single()"
    />
    <button type="button" id="after">After</button>`,
})
class HostComponent {
  readonly days = signal<number[]>([]);
  readonly none = signal<string | undefined>(undefined);
  readonly single = signal(false);
  readonly form = form(this.days);
  readonly options = [
    { value: 1, label: 'Mon' },
    { value: 2, label: 'Tue' },
    { value: 3, key: 'days.wed' },
  ];
}

describe('ChipsComponent', () => {
  it('keeps the chosen ones pressed, in the order of the options', () => {
    const { fixture, el, host } = renderHost(HostComponent);
    clickButton(el, 'days.wed');
    clickButton(el, 'Mon');
    fixture.detectChanges();
    expect(host.days()).toEqual([1, 3]);
    expect(findButton(el, 'Mon').getAttribute('aria-pressed')).toBe('true');
    expect(findButton(el, 'Tue').getAttribute('aria-pressed')).toBe('false');
    clickButton(el, 'Mon');
    expect(host.days()).toEqual([3]);
  });

  it('has a button for none of them, pressed until another is', () => {
    const { fixture, el, host } = renderHost(HostComponent);
    host.none.set('days.any');
    fixture.detectChanges();
    const any = findButton(el, 'days.any');
    expect(any.getAttribute('aria-pressed')).toBe('true');
    clickButton(el, 'Mon');
    fixture.detectChanges();
    expect(any.getAttribute('aria-pressed')).toBe('false');
    any.click();
    fixture.detectChanges();
    expect(host.days()).toEqual([]);
    expect(findButton(el, 'Mon').getAttribute('aria-pressed')).toBe('false');
  });

  it('lets go of the one before when only one can be pressed', () => {
    const { fixture, el, host } = renderHost(HostComponent);
    host.single.set(true);
    fixture.detectChanges();
    clickButton(el, 'Mon');
    clickButton(el, 'Tue');
    expect(host.days()).toEqual([2]);
    clickButton(el, 'Tue');
    expect(host.days()).toEqual([]);
  });

  it('is left once the focus goes out of the group, not from one to the next', () => {
    const { el, host } = renderHost(HostComponent);
    const leave = (to: HTMLElement) =>
      findButton(el, 'Mon').dispatchEvent(
        new FocusEvent('focusout', { bubbles: true, relatedTarget: to }),
      );
    leave(findButton(el, 'Tue'));
    expect(host.form().touched()).toBe(false);
    leave(el.querySelector<HTMLElement>('#after')!);
    expect(host.form().touched()).toBe(true);
  });
});
