import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmProgress } from './hlm-progress.directive';

@Component({
  imports: [HlmProgress],
  template: '<hlm-progress class="test-extra"></hlm-progress>',
})
class Host {}

describe('HlmProgress', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="progress"]');
    expect(el.getAttribute('data-slot')).toBe('progress');
    expect(el.classList).toContain('bg-muted');
    expect(el.classList).toContain('test-extra');
  });
});
