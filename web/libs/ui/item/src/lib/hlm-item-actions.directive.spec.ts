import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemActions } from './hlm-item-actions.directive';

@Component({
  imports: [HlmItemActions],
  template: '<div hlmItemActions class="test-extra"></div>',
})
class Host {}

describe('HlmItemActions', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-actions"]');
    expect(el.getAttribute('data-slot')).toBe('item-actions');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
