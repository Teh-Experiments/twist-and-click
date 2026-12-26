import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDialogImports, HlmDialogService, holdDialog } from '../../index';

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

describe('HlmDialogContent', () => {
  it('is the open panel, with a close button', async () => {
    const { fixture, trigger, find } = await open();
    const content = find('[data-slot="dialog-content"]');
    expect(content.getAttribute('data-state')).toBe('open');
    expect(content.classList).toContain('test-extra');
    const close = content.querySelector<HTMLButtonElement>('button.absolute')!;
    expect(close.textContent).toContain('Close');
    close.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('data-state')).toBe('closed');
  });

  it('has no working close button while the dialog is held open', () => {
    const ref = TestBed.inject(HlmDialogService).open<never>(Host);
    TestBed.tick();
    const panels = document.querySelectorAll('[data-slot="dialog-content"]');
    const close = panels[panels.length - 1].querySelector<HTMLButtonElement>('button.absolute')!;
    holdDialog(ref, true);
    TestBed.tick();
    expect(close.disabled).toBe(true);
    holdDialog(ref, false);
    TestBed.tick();
    expect(close.disabled).toBe(false);
    ref.close();
  });
});
