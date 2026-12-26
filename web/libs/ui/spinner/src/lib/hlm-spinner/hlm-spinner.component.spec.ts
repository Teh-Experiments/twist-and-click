import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSpinner } from './hlm-spinner.component';

@Component({
  imports: [HlmSpinner],
  template: '<hlm-spinner class="test-extra"></hlm-spinner>',
})
class Host {}

describe('HlmSpinner', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="spinner"]');
    expect(el.getAttribute('data-slot')).toBe('spinner');
    expect(el.classList).toContain('inline-flex');
    expect(el.classList).toContain('test-extra');
  });
});
