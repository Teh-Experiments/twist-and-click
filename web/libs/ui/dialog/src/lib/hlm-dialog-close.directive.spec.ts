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

describe('HlmDialogClose', () => {
  it('closes the dialog it sits in', async () => {
    const { fixture, trigger, find } = await open();
    expect(find('.done').getAttribute('data-slot')).toBe('dialog-close');
    find('.done').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('data-state')).toBe('closed');
  });
});
