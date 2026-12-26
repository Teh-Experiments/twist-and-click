import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemTitle } from './hlm-item-title.directive';

@Component({
  imports: [HlmItemTitle],
  template: '<div hlmItemTitle class="test-extra"></div>',
})
class Host {}

describe('HlmItemTitle', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-title"]');
    expect(el.getAttribute('data-slot')).toBe('item-title');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
