import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmItem,
  HlmItemActions,
  HlmItemContent,
  HlmItemDescription,
  HlmItemFooter,
  HlmItemGroup,
  HlmItemHeader,
  HlmItemMedia,
  HlmItemSeparator,
  HlmItemTitle,
  injectHlmItemConfig,
  injectHlmItemMediaConfig,
  provideHlmItemConfig,
  provideHlmItemMediaConfig,
} from './index';

@Component({
  imports: [
    HlmItemActions,
    HlmItemContent,
    HlmItemDescription,
    HlmItemFooter,
    HlmItemGroup,
    HlmItemHeader,
    HlmItemMedia,
    HlmItemSeparator,
    HlmItemTitle,
    HlmItem,
  ],
  template: `
    <div hlmItemActions class="mine"></div>
    <div hlmItemContent class="mine"></div>
    <div hlmItemDescription class="mine"></div>
    <div hlmItemFooter class="mine"></div>
    <div hlmItemGroup class="mine"></div>
    <div hlmItemHeader class="mine"></div>
    <div hlmItemMedia class="mine"></div>
    <div hlmItemSeparator class="mine"></div>
    <div hlmItemTitle class="mine"></div>
    <div hlmItem class="mine"></div>
  `,
})
class Parts {}

describe('HlmItem', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'item-actions',
      'item-content',
      'item-description',
      'item-footer',
      'item-group',
      'item-header',
      'item-media',
      'item-separator',
      'item-title',
      'item',
    ]);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });

  it('item config defaults to the default look for items and their media', () => {
    expect(TestBed.runInInjectionContext(injectHlmItemConfig)).toEqual({
      variant: 'default',
      size: 'default',
    });
    expect(TestBed.runInInjectionContext(injectHlmItemMediaConfig)).toEqual({
      variant: 'default',
    });
  });

  it('item config takes what the providers set, keeping the rest', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHlmItemConfig({ size: 'sm' }),
        provideHlmItemMediaConfig({ variant: 'icon' }),
      ],
    });
    expect(TestBed.runInInjectionContext(injectHlmItemConfig)).toEqual({
      variant: 'default',
      size: 'sm',
    });
    expect(TestBed.runInInjectionContext(injectHlmItemMediaConfig)).toEqual({ variant: 'icon' });
  });
});
