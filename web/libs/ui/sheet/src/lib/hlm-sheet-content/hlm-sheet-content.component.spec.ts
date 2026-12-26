import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSheetImports } from '../../index';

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

describe('HlmSheetContent', () => {
  it('slides in from its side with a close button', async () => {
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
});
