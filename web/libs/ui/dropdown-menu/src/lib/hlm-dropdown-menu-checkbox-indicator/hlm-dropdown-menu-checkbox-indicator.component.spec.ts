import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuCheckboxIndicator } from './hlm-dropdown-menu-checkbox-indicator.component';

@Component({
  imports: [HlmDropdownMenuCheckboxIndicator],
  template:
    '<hlm-dropdown-menu-checkbox-indicator class="test-extra"></hlm-dropdown-menu-checkbox-indicator>',
})
class Host {}

describe('HlmDropdownMenuCheckboxIndicator', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="dropdown-menu-checkbox-item-indicator"]',
    );
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-checkbox-item-indicator');
    expect(el.classList).toContain('absolute');
    expect(el.classList).toContain('test-extra');
  });
});
