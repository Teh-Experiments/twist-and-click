import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmLabel } from './hlm-label.directive';

@Component({
  imports: [HlmLabel],
  template: '<div hlmLabel class="test-extra"></div>',
})
class Host {}

describe('HlmLabel', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="label"]');
    expect(el.getAttribute('data-slot')).toBe('label');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
