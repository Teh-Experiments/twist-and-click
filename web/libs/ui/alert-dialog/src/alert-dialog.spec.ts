import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmAlertDialog,
  HlmAlertDialogAction,
  HlmAlertDialogFooter,
  HlmAlertDialogHeader,
  HlmAlertDialogImports,
  HlmAlertDialogMedia,
  HlmAlertDialogTrigger,
} from './index';

@Component({
  imports: [
    HlmAlertDialogAction,
    HlmAlertDialogFooter,
    HlmAlertDialogHeader,
    HlmAlertDialogMedia,
    HlmAlertDialogTrigger,
    HlmAlertDialog,
  ],
  template: `
    <button hlmAlertDialogAction class="mine"></button>
    <div hlmAlertDialogFooter class="mine"></div>
    <div hlmAlertDialogHeader class="mine"></div>
    <div hlmAlertDialogMedia class="mine"></div>
    <button hlmAlertDialogTrigger class="mine"></button>
    <hlm-alert-dialog class="mine"></hlm-alert-dialog>
  `,
})
class Parts {}

@Component({
  imports: [HlmAlertDialogImports],
  template: `
    <hlm-alert-dialog>
      <button hlmAlertDialogTrigger>Open</button>
      <hlm-alert-dialog-content *hlmAlertDialogPortal="let ctx" size="sm">
        <hlm-alert-dialog-header>
          <hlm-alert-dialog-media>!</hlm-alert-dialog-media>
          <h3 hlmAlertDialogTitle class="test-extra">Delete it?</h3>
          <p hlmAlertDialogDescription class="test-extra">It cannot be undone.</p>
        </hlm-alert-dialog-header>
        <hlm-alert-dialog-footer>
          <button hlmAlertDialogCancel>Cancel</button>
          <button hlmAlertDialogAction type="submit">Delete</button>
        </hlm-alert-dialog-footer>
      </hlm-alert-dialog-content>
    </hlm-alert-dialog>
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

describe('HlmAlertDialog', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'alert-dialog-action',
      'alert-dialog-footer',
      'alert-dialog-header',
      'alert-dialog-media',
      'alert-dialog-trigger',
      null,
    ]);
    // Only what has no look of its own is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([
      'alert-dialog-trigger',
      null,
    ]);
  });

  it('HlmAlertDialogCancel is an outline button that closes the dialog', async () => {
    const { fixture, trigger, find } = await open();
    const cancel = find('[data-slot="alert-dialog-cancel"]');
    expect(cancel.getAttribute('type')).toBe('button');
    expect(cancel.classList).toContain('border-border');
    cancel.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('data-state')).toBe('closed');
  });

  it('HlmAlertDialogContent is the panel of the open dialog, in the size it is given', async () => {
    const { find } = await open();
    const content = find('[data-slot="alert-dialog-content"]');
    expect(content.getAttribute('data-state')).toBe('open');
    expect(content.getAttribute('data-size')).toBe('sm');
    expect(content.classList).toContain('bg-popover');
  });

  it('HlmAlertDialogDescription styles the description and describes the dialog with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="alert-dialog-description"]');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="alertdialog"]').getAttribute('aria-describedby')).toBe(el.id);
  });

  it('HlmAlertDialogOverlay dims the page behind the open dialog', async () => {
    const { find } = await open();
    expect(find('.cdk-overlay-backdrop').classList).toContain('bg-black/10');
  });

  it('HlmAlertDialogPortal renders the content in an overlay once the trigger is clicked', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(document.querySelector('[data-slot="alert-dialog-content"]')).toBeNull();
    const { find, trigger } = await open();
    expect(find('[data-slot="alert-dialog-content"]').getAttribute('data-state')).toBe('open');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('HlmAlertDialogTitle styles the title and names the dialog with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="alert-dialog-title"]');
    expect(el.classList).toContain('text-lg');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="alertdialog"]').getAttribute('aria-labelledby')).toBe(el.id);
  });
});
