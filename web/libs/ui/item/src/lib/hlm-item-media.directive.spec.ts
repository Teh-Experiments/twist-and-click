import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemMedia } from './hlm-item-media.directive';

@Component({
  imports: [HlmItemMedia],
  template: '<div hlmItemMedia class="test-extra"></div>',
})
class Host {}

describe('HlmItemMedia', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-media"]');
    expect(el.getAttribute('data-slot')).toBe('item-media');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
