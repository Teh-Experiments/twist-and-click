import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmInput } from './index';

@Component({
  imports: [HlmInput],
  template: ` <div hlmInput class="mine"></div> `,
})
class Parts {}

describe('HlmInput', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['input']);
  });
});
