import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenu } from './hlm-dropdown-menu.directive';

@Component({
  imports: [HlmDropdownMenu],
  template: '<div hlmDropdownMenu class="test-extra"></div>',
})
class Host {}

describe('HlmDropdownMenu', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="dropdown-menu"]');
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu');
    expect(el.classList).toContain('motion-safe:data-open:animate-in');
    expect(el.classList).toContain('test-extra');
  });
});
