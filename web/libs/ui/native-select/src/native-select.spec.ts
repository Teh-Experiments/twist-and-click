import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmNativeSelect,
  HlmNativeSelectImports,
  HlmNativeSelectOptGroup,
  HlmNativeSelectOption,
} from './index';

@Component({
  imports: [HlmNativeSelectOptGroup, HlmNativeSelectOption],
  template: `
    <optgroup hlmNativeSelectOptGroup class="mine"></optgroup>
    <option hlmNativeSelectOption class="mine"></option>
  `,
})
class Parts {}

@Component({
  imports: [HlmNativeSelectImports],
  template: `<hlm-native-select
    selectId="room"
    size="sm"
    selectClass="w-40"
    selectIconClass="text-brand"
    [value]="value()"
    [forceInvalid]="invalid()"
    (valueChange)="changed = $event"
  >
    <option hlmNativeSelectOption value="a">Room A</option>
    <option hlmNativeSelectOption value="b">Room B</option>
  </hlm-native-select>`,
})
class Host {
  readonly value = signal('a');
  readonly invalid = signal(false);
  readonly select = viewChild.required(HlmNativeSelect);
  changed: string | null | undefined = null;
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const select: HTMLSelectElement = fixture.nativeElement.querySelector('select');
  return { fixture, host: fixture.componentInstance, select };
}

describe('HlmNativeSelect', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'native-select-optgroup',
      'native-select-option',
    ]);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });

  it('HlmNativeSelect wraps a styled select with its arrow, in the size and classes it is given', () => {
    const { fixture, select } = render();
    expect(select.id).toBe('room');
    expect(select.getAttribute('data-size')).toBe('sm');
    expect(select.classList).toContain('w-40');
    expect(select.value).toBe('a');
    const icon = fixture.nativeElement.querySelector('[data-slot="native-select-icon"]');
    expect(icon.classList).toContain('text-brand');
    expect(select.getAttribute('aria-invalid')).toBeNull();
  });

  it('HlmNativeSelect tells the page and the form when another option is picked', () => {
    const { host, select } = render();
    const onChange = vi.fn();
    const onTouched = vi.fn();
    host.select().registerOnChange(onChange);
    host.select().registerOnTouched(onTouched);
    select.value = 'b';
    select.dispatchEvent(new Event('change'));
    expect(host.changed).toBe('b');
    expect(onChange).toHaveBeenCalledWith('b');
    select.dispatchEvent(new Event('blur'));
    expect(onTouched).toHaveBeenCalledTimes(2);
  });

  it('HlmNativeSelect follows the form, and shows when it is invalid', () => {
    const { fixture, host, select } = render();
    host.select().writeValue('b');
    host.select().setDisabledState(true);
    host.invalid.set(true);
    fixture.detectChanges();
    expect(select.value).toBe('b');
    expect(select.disabled).toBe(true);
    expect(select.getAttribute('aria-invalid')).toBe('true');
  });
});
