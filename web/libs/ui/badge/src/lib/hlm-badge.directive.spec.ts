import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmBadge } from './hlm-badge.directive';

@Component({
  imports: [HlmBadge],
  template: '<div hlmBadge class="test-extra"></div>',
})
class Host {}

describe('HlmBadge', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="badge"]');
    expect(el.getAttribute('data-slot')).toBe('badge');
    expect(el.classList).toContain('h-5');
    expect(el.classList).toContain('test-extra');
  });
});
