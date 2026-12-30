import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSwitch } from './index';

@Component({
  imports: [HlmSwitch],
  template: '<hlm-switch [checked]="true" />',
})
class ThumbHost {}

@Component({
  imports: [HlmSwitch],
  template: `<hlm-switch
    class="test-extra"
    size="sm"
    inputId="notify"
    [checked]="checked()"
    (checkedChange)="changed = $event"
  />`,
})
class Host {
  readonly checked = signal(false);
  readonly switch = viewChild.required(HlmSwitch);
  changed: boolean | null = null;
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[role="switch"]');
  return { fixture, host: fixture.componentInstance, button };
}

describe('HlmSwitch', () => {
  it('HlmSwitchThumb is the round thumb, moved over when the switch is on', () => {
    const fixture = TestBed.createComponent(ThumbHost);
    fixture.detectChanges();
    const thumb: HTMLElement = fixture.nativeElement.querySelector('[data-slot="switch-thumb"]');
    expect(thumb.classList).toContain('rounded-full');
    expect(thumb.getAttribute('data-state')).toBe('checked');
  });

  it('HlmSwitch draws a switch with its thumb, in the size and with the classes it is given', () => {
    const { button } = render();
    expect(button.id).toBe('notify');
    expect(button.classList).toContain('test-extra');
    expect(button.getAttribute('data-size')).toBe('sm');
    expect(button.querySelector('[data-slot="switch-thumb"]')).not.toBeNull();
  });

  it('HlmSwitch turns on when clicked and tells the form and the page', () => {
    const { fixture, host, button } = render();
    const onChange = vi.fn();
    const onTouched = vi.fn();
    host.switch().registerOnChange(onChange);
    host.switch().registerOnTouched(onTouched);
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-checked')).toBe('true');
    expect(host.changed).toBe(true);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('HlmSwitch follows the form: its value and its disabled state', () => {
    const { fixture, host, button } = render();
    host.switch().writeValue(true);
    fixture.detectChanges();
    expect(button.getAttribute('aria-checked')).toBe('true');
    host.switch().setDisabledState(true);
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    button.click();
    fixture.detectChanges();
    expect(host.changed).toBeNull();
  });
});
