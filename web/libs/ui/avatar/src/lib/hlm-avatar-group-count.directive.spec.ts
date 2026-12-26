import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAvatarGroupCount } from './hlm-avatar-group-count.directive';

@Component({
  imports: [HlmAvatarGroupCount],
  template: '<div hlmAvatarGroupCount class="test-extra"></div>',
})
class Host {}

describe('HlmAvatarGroupCount', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="avatar-group-count"]');
    expect(el.getAttribute('data-slot')).toBe('avatar-group-count');
    expect(el.classList).toContain('bg-muted');
    expect(el.classList).toContain('test-extra');
  });
});
