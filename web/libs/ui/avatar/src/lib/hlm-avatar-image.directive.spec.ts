import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAvatarImports } from '../index';
import { HlmAvatarImage } from './hlm-avatar-image.directive';

@Component({
  imports: [HlmAvatarImports],
  template: `<hlm-avatar>
    <img hlmAvatarImage src="/me.webp" alt="Me" class="test-extra" />
    <span hlmAvatarFallback>ME</span>
  </hlm-avatar>`,
})
class Host {
  readonly image = viewChild.required(HlmAvatarImage);
}

describe('HlmAvatarImage', () => {
  it('fills the round avatar, and the fallback shows until it loads', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const img: HTMLImageElement = fixture.nativeElement.querySelector('img');
    expect(img.getAttribute('data-slot')).toBe('avatar-image');
    expect(img.classList).toContain('object-cover');
    expect(img.classList).toContain('test-extra');
    expect(fixture.componentInstance.image().canShow()).toBe(false);
  });
});
