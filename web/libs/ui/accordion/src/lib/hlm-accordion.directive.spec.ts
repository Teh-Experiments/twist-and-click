import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAccordion } from './hlm-accordion.directive';

@Component({
  imports: [HlmAccordion],
  template: '<div hlmAccordion class="test-extra"></div>',
})
class Host {}

describe('HlmAccordion', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="accordion"]');
    expect(el.getAttribute('data-slot')).toBe('accordion');
    expect(el.classList).toContain('flex');
    expect(el.classList).toContain('test-extra');
  });
});
