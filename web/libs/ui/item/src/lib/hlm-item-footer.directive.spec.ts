import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemFooter } from './hlm-item-footer.directive';

@Component({
  imports: [HlmItemFooter],
  template: '<div hlmItemFooter class="test-extra"></div>',
})
class Host {}

describe('HlmItemFooter', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-footer"]');
    expect(el.getAttribute('data-slot')).toBe('item-footer');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
