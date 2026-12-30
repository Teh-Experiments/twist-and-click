import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmToggle } from './index';

@Component({
  imports: [HlmToggle],
  template: ` <button hlmToggle class="mine"></button> `,
})
class Parts {}

describe('HlmToggle', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['toggle']);
  });
});
