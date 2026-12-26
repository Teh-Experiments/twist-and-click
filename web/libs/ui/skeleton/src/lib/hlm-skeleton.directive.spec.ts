import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSkeleton } from './hlm-skeleton.directive';

@Component({
  imports: [HlmSkeleton],
  template: '<div hlmSkeleton class="test-extra"></div>',
})
class Host {}

describe('HlmSkeleton', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="skeleton"]');
    expect(el.getAttribute('data-slot')).toBe('skeleton');
    expect(el.classList).toContain('bg-muted');
    expect(el.classList).toContain('test-extra');
  });
});
