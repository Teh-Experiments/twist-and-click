import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmNativeSelectOptGroup } from './hlm-native-select-opt-group.directive';

@Component({
  imports: [HlmNativeSelectOptGroup],
  template: '<optgroup hlmNativeSelectOptGroup class="test-extra"></optgroup>',
})
class Host {}

describe('HlmNativeSelectOptGroup', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="native-select-optgroup"]',
    );
    expect(el.getAttribute('data-slot')).toBe('native-select-optgroup');
    expect(el.classList).toContain('bg-[Canvas]');
    expect(el.classList).toContain('test-extra');
  });
});
