import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuSeparator } from './hlm-dropdown-menu-separator.directive';

@Component({
  imports: [HlmDropdownMenuSeparator],
  template: '<div hlmDropdownMenuSeparator class="test-extra"></div>',
})
class Host {}

describe('HlmDropdownMenuSeparator', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="dropdown-menu-separator"]',
    );
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-separator');
    expect(el.classList).toContain('bg-border');
    expect(el.classList).toContain('test-extra');
  });
});
