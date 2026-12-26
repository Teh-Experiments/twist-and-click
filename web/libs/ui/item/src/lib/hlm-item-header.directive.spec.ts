import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemHeader } from './hlm-item-header.directive';

@Component({
  imports: [HlmItemHeader],
  template: '<div hlmItemHeader class="test-extra"></div>',
})
class Host {}

describe('HlmItemHeader', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-header"]');
    expect(el.getAttribute('data-slot')).toBe('item-header');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
