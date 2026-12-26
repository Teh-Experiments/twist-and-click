import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAvatarBadge } from './hlm-avatar-badge.directive';

@Component({
  imports: [HlmAvatarBadge],
  template: '<div hlmAvatarBadge class="test-extra"></div>',
})
class Host {}

describe('HlmAvatarBadge', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="avatar-badge"]');
    expect(el.getAttribute('data-slot')).toBe('avatar-badge');
    expect(el.classList).toContain('bg-primary');
    expect(el.classList).toContain('test-extra');
  });
});
