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

describe('HlmSheetPortal', () => {
  it('renders the content in an overlay once the trigger is clicked', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull();
    const { find, trigger } = await open();
    expect(find('[data-slot="sheet-content"]').getAttribute('data-state')).toBe('open');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });
});
