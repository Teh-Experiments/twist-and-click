import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuShortcut } from './hlm-dropdown-menu-shortcut.directive';

@Component({
  imports: [HlmDropdownMenuShortcut],
  template: '<div hlmDropdownMenuShortcut class="test-extra"></div>',
})
class Host {}

describe('HlmDropdownMenuShortcut', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="dropdown-menu-shortcut"]',
    );
    expect(el.getAttribute('data-slot')).toBe('dropdown-menu-shortcut');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
