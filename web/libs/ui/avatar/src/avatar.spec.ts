import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmAvatar,
  HlmAvatarBadge,
  HlmAvatarGroup,
  HlmAvatarGroupCount,
  HlmAvatarImage,
  HlmAvatarImports,
} from './index';

@Component({
  imports: [HlmAvatarBadge, HlmAvatarGroupCount, HlmAvatarGroup, HlmAvatar],
  template: `
    <div hlmAvatarBadge class="mine"></div>
    <div hlmAvatarGroupCount class="mine"></div>
    <div hlmAvatarGroup class="mine"></div>
    <div hlmAvatar class="mine"></div>
  `,
})
class Parts {}

@Component({
  imports: [HlmAvatarImports],
  template: `<hlm-avatar size="sm">
    <span hlmAvatarFallback class="test-extra">AB</span>
  </hlm-avatar>`,
})
class FallbackHost {}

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

describe('HlmAvatar', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'avatar-badge',
      'avatar-group-count',
      'avatar-group',
      'avatar',
    ]);
  });

  it('HlmAvatarFallback shows the initials in a muted circle when there is no picture', () => {
    const fixture = TestBed.createComponent(FallbackHost);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="avatar-fallback"]');
    expect(el.textContent).toBe('AB');
    expect(el.classList).toContain('bg-muted');
    expect(el.classList).toContain('test-extra');
  });

  it('HlmAvatarImage fills the round avatar, and the fallback shows until it loads', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const img: HTMLImageElement = fixture.nativeElement.querySelector('img');
    expect(img.getAttribute('data-slot')).toBe('avatar-image');
    expect(img.classList).toContain('object-cover');
    expect(img.classList).toContain('test-extra');
    expect(fixture.componentInstance.image().canShow()).toBe(false);
  });
});
