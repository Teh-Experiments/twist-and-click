import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmNativeSelectOption } from './hlm-native-select-option.directive';

@Component({
  imports: [HlmNativeSelectOption],
  template: '<option hlmNativeSelectOption class="test-extra"></option>',
})
class Host {}

describe('HlmNativeSelectOption', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="native-select-option"]',
    );
    expect(el.getAttribute('data-slot')).toBe('native-select-option');
    expect(el.classList).toContain('bg-[Canvas]');
    expect(el.classList).toContain('test-extra');
  });
});
