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

describe('HlmSheetClose', () => {
  it('closes the sheet it sits in', async () => {
    const { fixture, trigger, find } = await open();
    expect(find('.done').getAttribute('data-slot')).toBe('sheet-close');
    find('.done').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('data-state')).toBe('closed');
  });
});
