import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmEmptyMedia } from './hlm-empty-media.directive';

@Component({
  imports: [HlmEmptyMedia],
  template: '<div hlmEmptyMedia class="test-extra"></div>',
})
class Host {}

describe('HlmEmptyMedia', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="empty-media"]');
    expect(el.getAttribute('data-slot')).toBe('empty-media');
    expect(el.classList).toContain('mb-2');
    expect(el.classList).toContain('test-extra');
  });
});
