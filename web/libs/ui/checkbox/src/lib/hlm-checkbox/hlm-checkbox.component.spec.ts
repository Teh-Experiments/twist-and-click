import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NgIcon } from '@ng-icons/core';
import { HlmCheckbox } from './hlm-checkbox.component';

@Component({
  imports: [HlmCheckbox],
  template: `<hlm-checkbox
    class="test-extra"
    inputId="terms"
    aria-label="I agree"
    [checked]="checked()"
    [forceInvalid]="invalid()"
    [indeterminate]="some()"
    (checkedChange)="changed = $event"
  />`,
})
class Host {
  readonly checked = signal(false);
  readonly some = signal(false);
  readonly invalid = signal(false);
  readonly box = viewChild.required(HlmCheckbox);
  changed: boolean | null = null;
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[role="checkbox"]');
  return { fixture, host: fixture.componentInstance, button };
}

describe('HlmCheckbox', () => {
  it('draws the box with the classes and label it is given, and no tick yet', () => {
    const { fixture, button } = render();
    const host: HTMLElement = fixture.nativeElement.querySelector('hlm-checkbox');
    expect(host.getAttribute('data-slot')).toBe('checkbox');
    expect(host.getAttribute('aria-label')).toBeNull();
    expect(button.id).toBe('terms');
    expect(button.getAttribute('aria-label')).toBe('I agree');
    expect(button.classList).toContain('test-extra');
    expect(button.querySelector('ng-icon')).toBeNull();
  });

  it('ticks when clicked and tells the form and the page', () => {
    const { fixture, host, button } = render();
    const onChange = vi.fn();
    const onTouched = vi.fn();
    host.box().registerOnChange(onChange);
    host.box().registerOnTouched(onTouched);
    button.click();
    fixture.detectChanges();
    expect(button.querySelector('ng-icon')).not.toBeNull();
    expect(host.changed).toBe(true);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('follows the form: its value and its disabled state', () => {
    const { fixture, host, button } = render();
    host.box().writeValue(true);
    fixture.detectChanges();
    expect(button.getAttribute('aria-checked')).toBe('true');
    host.box().setDisabledState(true);
    fixture.detectChanges();
    button.click();
    fixture.detectChanges();
    expect(host.changed).toBeNull();
    expect(fixture.nativeElement.querySelector('hlm-checkbox').hasAttribute('data-disabled')).toBe(
      true,
    );
  });

  it('shows a dash when only some are ticked, and ticks on a click', () => {
    const { fixture, host, button } = render();
    host.some.set(true);
    fixture.detectChanges();
    expect(button.getAttribute('aria-checked')).toBe('mixed');
    const icon = () => fixture.debugElement.query(By.directive(NgIcon)).injector.get(NgIcon).name();
    expect(icon()).toBe('iconoirMinus');
    button.click();
    fixture.detectChanges();
    expect(host.changed).toBe(true);
    expect(icon()).toBe('iconoirCheck');
  });

  it('shows the error colours when forced invalid', () => {
    const { fixture, host, button } = render();
    host.invalid.set(true);
    fixture.detectChanges();
    expect(button.classList).toContain('border-destructive');
  });
});
