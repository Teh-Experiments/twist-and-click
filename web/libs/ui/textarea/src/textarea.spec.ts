import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTextarea } from './index';

@Component({
  imports: [HlmTextarea],
  template: ` <div hlmTextarea class="mine"></div> `,
})
class Parts {}

describe('HlmTextarea', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['textarea']);
  });
});
