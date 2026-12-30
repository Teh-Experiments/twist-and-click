import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmLabel } from './index';

@Component({
  imports: [HlmLabel],
  template: ` <div hlmLabel class="mine"></div> `,
})
class Parts {}

describe('HlmLabel', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['label']);
  });
});
