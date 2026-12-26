import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuSubTrigger } from './hlm-dropdown-menu-sub-trigger.directive';

@Component({
  imports: [HlmDropdownMenuSubTrigger],
  template: '<div hlmDropdownMenuSubTrigger class="test-extra"></div>',
})
class Host {}

describe('HlmDropdownMenuSubTrigger', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="dropdown-menu-sub-trigger"]',
    );
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-sub-trigger');
    expect(el.classList).toContain('aria-expanded:bg-accent');
    expect(el.classList).toContain('test-extra');
  });
});
