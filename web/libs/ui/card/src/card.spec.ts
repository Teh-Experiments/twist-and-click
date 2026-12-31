import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmCard,
  HlmCardAction,
  HlmCardContent,
  HlmCardDescription,
  HlmCardFooter,
  HlmCardHeader,
  HlmCardTitle,
  injectHlmCardConfig,
  provideHlmCardConfig,
} from './index';

@Component({
  imports: [
    HlmCardAction,
    HlmCardContent,
    HlmCardDescription,
    HlmCardFooter,
    HlmCardHeader,
    HlmCardTitle,
    HlmCard,
  ],
  template: `
    <div hlmCardAction class="mine"></div>
    <div hlmCardContent class="mine"></div>
    <div hlmCardDescription class="mine"></div>
    <div hlmCardFooter class="mine"></div>
    <div hlmCardHeader class="mine"></div>
    <div hlmCardTitle class="mine"></div>
    <div hlmCard class="mine"></div>
  `,
})
class Parts {}

describe('HlmCard', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'card-action',
      'card-content',
      'card-description',
      'card-footer',
      'card-header',
      'card-title',
      'card',
    ]);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });

  it('card config defaults to the default size', () => {
    expect(TestBed.runInInjectionContext(injectHlmCardConfig)).toEqual({ size: 'default' });
  });

  it('card config takes the size a provider sets', () => {
    TestBed.configureTestingModule({ providers: [provideHlmCardConfig({ size: 'sm' })] });
    expect(TestBed.runInInjectionContext(injectHlmCardConfig)).toEqual({ size: 'sm' });
  });
});
