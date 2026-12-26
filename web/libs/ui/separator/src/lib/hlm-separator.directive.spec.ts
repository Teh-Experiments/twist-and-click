import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSeparator } from './hlm-separator.directive';

@Component({
  imports: [HlmSeparator],
  template: '<div hlmSeparator class="test-extra"></div>',
})
class Host {}

describe('HlmSeparator', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="separator"]');
    expect(el.getAttribute('data-slot')).toBe('separator');
    expect(el.classList).toContain('test-extra');
  });
});
