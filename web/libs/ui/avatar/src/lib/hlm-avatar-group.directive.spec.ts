import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAvatarGroup } from './hlm-avatar-group.directive';

@Component({
  imports: [HlmAvatarGroup],
  template: '<div hlmAvatarGroup class="test-extra"></div>',
})
class Host {}

describe('HlmAvatarGroup', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="avatar-group"]');
    expect(el.getAttribute('data-slot')).toBe('avatar-group');
    expect(el.classList).toContain('*:data-[slot=avatar]:ring-background');
    expect(el.classList).toContain('test-extra');
  });
});
