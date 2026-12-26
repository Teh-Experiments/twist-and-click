import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemGroup } from './hlm-item-group.directive';

@Component({
  imports: [HlmItemGroup],
  template: '<div hlmItemGroup class="test-extra"></div>',
})
class Host {}

describe('HlmItemGroup', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-group"]');
    expect(el.getAttribute('data-slot')).toBe('item-group');
    expect(el.classList).toContain('gap-4');
    expect(el.classList).toContain('test-extra');
  });
});
