import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSkeleton } from './index';

@Component({
  imports: [HlmSkeleton],
  template: ` <div hlmSkeleton class="mine"></div> `,
})
class Parts {}

describe('HlmSkeleton', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['skeleton']);
  });
});
