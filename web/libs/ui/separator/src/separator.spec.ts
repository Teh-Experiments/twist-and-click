import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSeparator } from './index';

@Component({
  imports: [HlmSeparator],
  template: ` <div hlmSeparator class="mine"></div> `,
})
class Parts {}

describe('HlmSeparator', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['separator']);
  });
});
