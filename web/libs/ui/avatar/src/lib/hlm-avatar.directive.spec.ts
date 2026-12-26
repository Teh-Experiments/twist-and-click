import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAvatar } from './hlm-avatar.directive';

@Component({
  imports: [HlmAvatar],
  template: '<div hlmAvatar class="test-extra"></div>',
})
class Host {}

describe('HlmAvatar', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="avatar"]');
    expect(el.getAttribute('data-slot')).toBe('avatar');
    expect(el.classList).toContain('size-8');
    expect(el.classList).toContain('test-extra');
  });
});
