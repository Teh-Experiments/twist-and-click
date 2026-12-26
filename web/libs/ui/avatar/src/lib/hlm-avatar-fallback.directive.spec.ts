import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAvatarImports } from '../index';

@Component({
  imports: [HlmAvatarImports],
  template: `<hlm-avatar size="sm">
    <span hlmAvatarFallback class="test-extra">AB</span>
  </hlm-avatar>`,
})
class Host {}

describe('HlmAvatarFallback', () => {
  it('shows the initials in a muted circle when there is no picture', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="avatar-fallback"]');
    expect(el.textContent).toBe('AB');
    expect(el.classList).toContain('bg-muted');
    expect(el.classList).toContain('test-extra');
  });
});
