import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuItemSubIndicator } from './hlm-dropdown-menu-item-sub-indicator.component';

@Component({
  imports: [HlmDropdownMenuItemSubIndicator],
  template:
    '<hlm-dropdown-menu-item-sub-indicator class="test-extra"></hlm-dropdown-menu-item-sub-indicator>',
})
class Host {}

describe('HlmDropdownMenuItemSubIndicator', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('.test-extra');
    expect(el.classList).toContain('ms-auto');
    expect(el.classList).toContain('test-extra');
  });
});
