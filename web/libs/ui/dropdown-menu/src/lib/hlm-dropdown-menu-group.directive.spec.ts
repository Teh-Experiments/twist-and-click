import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuGroup } from './hlm-dropdown-menu-group.directive';

@Component({
  imports: [HlmDropdownMenuGroup],
  template: '<div hlmDropdownMenuGroup class="test-extra"></div>',
})
class Host {}

describe('HlmDropdownMenuGroup', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="dropdown-menu-group"]',
    );
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-group');
    expect(el.classList).toContain('block');
    expect(el.classList).toContain('test-extra');
  });
});
