import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemContent } from './hlm-item-content.directive';

@Component({
  imports: [HlmItemContent],
  template: '<div hlmItemContent class="test-extra"></div>',
})
class Host {}

describe('HlmItemContent', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-content"]');
    expect(el.getAttribute('data-slot')).toBe('item-content');
    expect(el.classList).toContain('gap-1');
    expect(el.classList).toContain('test-extra');
  });
});
