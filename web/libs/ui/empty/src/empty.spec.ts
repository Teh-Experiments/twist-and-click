import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmEmpty,
  HlmEmptyContent,
  HlmEmptyDescription,
  HlmEmptyHeader,
  HlmEmptyMedia,
  HlmEmptyTitle,
} from './index';

@Component({
  imports: [
    HlmEmptyContent,
    HlmEmptyDescription,
    HlmEmptyHeader,
    HlmEmptyMedia,
    HlmEmptyTitle,
    HlmEmpty,
  ],
  template: `
    <div hlmEmptyContent class="mine"></div>
    <div hlmEmptyDescription class="mine"></div>
    <div hlmEmptyHeader class="mine"></div>
    <div hlmEmptyMedia class="mine"></div>
    <div hlmEmptyTitle class="mine"></div>
    <div hlmEmpty class="mine"></div>
  `,
})
class Parts {}

describe('HlmEmpty', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'empty-content',
      'empty-description',
      'empty-header',
      'empty-media',
      'empty-title',
      'empty',
    ]);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });
});
