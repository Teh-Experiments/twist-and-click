import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSheetImports } from '../index';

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

describe('HlmSheetTitle', () => {
  it('styles the title and names the sheet with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="sheet-title"]');
    expect(el.classList).toContain('font-medium');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="dialog"]').getAttribute('aria-labelledby')).toBe(el.id);
  });
});
