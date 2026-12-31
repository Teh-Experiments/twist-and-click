import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmPopover,
  HlmPopoverDescription,
  HlmPopoverHeader,
  HlmPopoverImports,
  HlmPopoverTitle,
  HlmPopoverTrigger,
} from './index';

@Component({
  imports: [
    HlmPopoverDescription,
    HlmPopoverHeader,
    HlmPopoverTitle,
    HlmPopoverTrigger,
    HlmPopover,
  ],
  template: `
    <div hlmPopoverDescription class="mine"></div>
    <div hlmPopoverHeader class="mine"></div>
    <div hlmPopoverTitle class="mine"></div>
    <button hlmPopoverTrigger class="mine"></button>
    <div hlmPopover class="mine"></div>
  `,
})
class Parts {}

@Component({
  imports: [HlmPopoverImports],
  template: `<hlm-popover>
    <button hlmPopoverTrigger>Open</button>
    <hlm-popover-content *hlmPopoverPortal="let ctx" class="test-extra"
      >Details</hlm-popover-content
    >
  </hlm-popover>`,
})
class ContentHost {}

@Component({
  imports: [HlmPopoverImports],
  template: `<hlm-popover>
    <button hlmPopoverTrigger>Open</button>
    <hlm-popover-content *hlmPopoverPortal="let ctx">
      <p class="inside">Details</p>
    </hlm-popover-content>
  </hlm-popover>`,
})
class Host {}

describe('HlmPopover', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'popover-description',
      'popover-header',
      'popover-title',
      'popover-trigger',
      'popover',
    ]);
    // Only what has no look of its own is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([
      'popover-trigger',
      'popover',
    ]);
  });

  it('HlmPopoverContent is the floating panel, open while its popover is', async () => {
    const fixture = TestBed.createComponent(ContentHost);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    await fixture.whenStable();
    const panel = document.querySelector<HTMLElement>('[data-slot="popover-content"]')!;
    expect(panel.getAttribute('data-state')).toBe('open');
    expect(panel.classList).toContain('bg-popover');
    expect(panel.classList).toContain('test-extra');
  });

  it('HlmPopoverPortal renders the popover content in an overlay once the trigger is clicked', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(document.querySelector('.inside')).toBeNull();
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector('.cdk-overlay-container .inside')!.textContent).toBe('Details');
  });
});
