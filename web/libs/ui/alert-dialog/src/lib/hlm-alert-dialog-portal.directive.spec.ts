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

describe('HlmAlertDialogPortal', () => {
  it('renders the content in an overlay once the trigger is clicked', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(document.querySelector('[data-slot="alert-dialog-content"]')).toBeNull();
    const { find, trigger } = await open();
    expect(find('[data-slot="alert-dialog-content"]').getAttribute('data-state')).toBe('open');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });
});
