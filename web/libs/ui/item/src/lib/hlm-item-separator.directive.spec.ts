import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemSeparator } from './hlm-item-separator.directive';

@Component({
  imports: [HlmItemSeparator],
  template: '<div hlmItemSeparator class="test-extra"></div>',
})
class Host {}

describe('HlmItemSeparator', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-separator"]');
    expect(el.getAttribute('data-slot')).toBe('item-separator');
    expect(el.classList).toContain('test-extra');
  });
});
