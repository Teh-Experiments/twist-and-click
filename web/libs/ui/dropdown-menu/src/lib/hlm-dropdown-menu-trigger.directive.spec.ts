import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuTrigger } from './hlm-dropdown-menu-trigger.directive';

@Component({
  imports: [HlmDropdownMenuTrigger],
  template: '<div hlmDropdownMenuTrigger class="test-extra"></div>',
})
class Host {}

describe('HlmDropdownMenuTrigger', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="dropdown-menu-trigger"]',
    );
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-trigger');
    expect(el.classList).toContain('test-extra');
  });
});
