import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDialogImports } from '../index';

@Component({
  imports: [HlmDialogImports],
  template: `
    <hlm-dialog>
      <button hlmDialogTrigger>Open</button>
      <hlm-dialog-content *hlmDialogPortal="let ctx" class="test-extra">
        <hlm-dialog-header>
          <h3 hlmDialogTitle class="test-extra">Title</h3>
          <p hlmDialogDescription class="test-extra">Words</p>
        </hlm-dialog-header>
        <hlm-dialog-footer><button hlmDialogClose class="done">Done</button></hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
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

describe('HlmDialogDescription', () => {
  it('styles the description and describes the dialog with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="dialog-description"]');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="dialog"]').getAttribute('aria-describedby')).toBe(el.id);
  });
});
