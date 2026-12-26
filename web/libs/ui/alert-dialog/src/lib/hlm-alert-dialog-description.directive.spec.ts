import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertDialogImports } from '../index';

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

describe('HlmAlertDialogDescription', () => {
  it('styles the description and describes the dialog with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="alert-dialog-description"]');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="alertdialog"]').getAttribute('aria-describedby')).toBe(el.id);
  });
});
