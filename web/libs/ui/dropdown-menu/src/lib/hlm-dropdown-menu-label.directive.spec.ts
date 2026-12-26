import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuLabel } from './hlm-dropdown-menu-label.directive';

@Component({
  imports: [HlmDropdownMenuLabel],
  template: '<div hlmDropdownMenuLabel class="test-extra"></div>',
})
class Host {}

describe('HlmDropdownMenuLabel', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="dropdown-menu-label"]',
    );
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-label');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
