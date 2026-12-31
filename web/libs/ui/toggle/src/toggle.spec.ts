import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmToggle } from './index';

@Component({
  imports: [HlmToggle],
  template: ` <button hlmToggle class="mine"></button> `,
})
class Parts {}

describe('HlmToggle', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['toggle']);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });
});
