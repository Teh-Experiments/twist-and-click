import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuRadioIndicator } from './hlm-dropdown-menu-radio-indicator.component';

@Component({
  imports: [HlmDropdownMenuRadioIndicator],
  template:
    '<hlm-dropdown-menu-radio-indicator class="test-extra"></hlm-dropdown-menu-radio-indicator>',
})
class Host {}

describe('HlmDropdownMenuRadioIndicator', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="dropdown-menu-radio-item-indicator"]',
    );
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-radio-item-indicator');
    expect(el.classList).toContain('absolute');
    expect(el.classList).toContain('test-extra');
  });
});
