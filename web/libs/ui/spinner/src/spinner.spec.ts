import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSpinner } from './index';

@Component({
  imports: [HlmSpinner],
  template: ` <hlm-spinner class="mine"></hlm-spinner> `,
})
class Parts {}

describe('HlmSpinner', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['spinner']);
  });
});
