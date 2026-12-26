import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuSub } from './hlm-dropdown-menu-sub.directive';

@Component({
  imports: [HlmDropdownMenuSub],
  template: '<div hlmDropdownMenuSub class="test-extra"></div>',
})
class Host {}

describe('HlmDropdownMenuSub', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="dropdown-menu-sub"]');
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-sub');
    expect(el.classList).toContain('motion-safe:data-open:animate-in');
    expect(el.classList).toContain('test-extra');
  });
});
