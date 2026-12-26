import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItemDescription } from './hlm-item-description.directive';

@Component({
  imports: [HlmItemDescription],
  template: '<div hlmItemDescription class="test-extra"></div>',
})
class Host {}

describe('HlmItemDescription', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item-description"]');
    expect(el.getAttribute('data-slot')).toBe('item-description');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
