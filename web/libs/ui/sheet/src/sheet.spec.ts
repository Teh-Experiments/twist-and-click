import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmSheet,
  HlmSheetFooter,
  HlmSheetHeader,
  HlmSheetImports,
  HlmSheetTrigger,
} from './index';

@Component({
  imports: [HlmSheetFooter, HlmSheetHeader, HlmSheetTrigger, HlmSheet],
  template: `
    <div hlmSheetFooter class="mine"></div>
    <div hlmSheetHeader class="mine"></div>
    <button hlmSheetTrigger class="mine"></button>
    <hlm-sheet class="mine"></hlm-sheet>
  `,
})
class Parts {}

@Component({
  imports: [HlmSheetImports],
  template: `
    <hlm-sheet side="left">
      <button hlmSheetTrigger>Open</button>
      <hlm-sheet-content *hlmSheetPortal="let ctx" class="test-extra">
        <hlm-sheet-header>
          <h3 hlmSheetTitle class="test-extra">Menu</h3>
          <p hlmSheetDescription class="test-extra">Pick a page</p>
        </hlm-sheet-header>
        <hlm-sheet-footer><button hlmSheetClose class="done">Done</button></hlm-sheet-footer>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
class Host {}

async function open() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button');
  trigger.click();
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, trigger, find: (q: string) => document.querySelector<HTMLElement>(q)! };
}

describe('HlmSheet', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'sheet-footer',
      'sheet-header',
      'sheet-trigger',
      null,
    ]);
    // Only what has no look of its own is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual(['sheet-trigger', null]);
  });

  it('HlmSheetClose closes the sheet it sits in', async () => {
    const { fixture, trigger, find } = await open();
    expect(find('.done').getAttribute('data-slot')).toBe('sheet-close');
    find('.done').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('data-state')).toBe('closed');
  });

  it('HlmSheetContent slides in from its side with a close button', async () => {
    const { fixture, trigger, find } = await open();
    const content = find('[data-slot="sheet-content"]');
    expect(content.getAttribute('data-side')).toBe('left');
    expect(content.classList).toContain('test-extra');
    const close = content.querySelector<HTMLButtonElement>('button.absolute')!;
    expect(close.textContent).toContain('Close');
    close.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('data-state')).toBe('closed');
  });

  it('HlmSheetDescription styles the description and describes the sheet with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="sheet-description"]');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="dialog"]').getAttribute('aria-describedby')).toBe(el.id);
  });

  it('HlmSheetOverlay dims the page behind the open sheet', async () => {
    const { find } = await open();
    expect(find('.cdk-overlay-backdrop').classList).toContain('bg-black/10');
  });

  it('HlmSheetPortal renders the content in an overlay once the trigger is clicked', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull();
    const { find, trigger } = await open();
    expect(find('[data-slot="sheet-content"]').getAttribute('data-state')).toBe('open');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('HlmSheetTitle styles the title and names the sheet with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="sheet-title"]');
    expect(el.classList).toContain('font-medium');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="dialog"]').getAttribute('aria-labelledby')).toBe(el.id);
  });
});
