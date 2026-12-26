import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSelectImports } from '../index';

@Component({
  imports: [HlmSelectImports],
  template: `
    <hlm-select-multiple
      [value]="many()"
      (valueChange)="many.set($event ?? [])"
      [itemToString]="label"
    >
      <hlm-select-trigger>
        <hlm-select-placeholder class="test-extra">None yet</hlm-select-placeholder>
        <hlm-select-values-content class="test-extra">
          <ng-template hlmSelectValues let-values>
            @for (v of values; track v) {
              <span class="chip">{{ label(v) }}</span>
            }
          </ng-template>
        </hlm-select-values-content>
      </hlm-select-trigger>
      <hlm-select-content *hlmSelectPortal>
        <hlm-select-item value="apple">Apple</hlm-select-item>
        <hlm-select-item value="pear">Pear</hlm-select-item>
      </hlm-select-content>
    </hlm-select-multiple>
    <hlm-select [value]="value()">
      <hlm-select-trigger>
        <ng-template hlmSelectValueTemplate let-v
          ><b class="picked">{{ label(v) }}</b></ng-template
        >
      </hlm-select-trigger>
      <hlm-select-content *hlmSelectPortal>
        <hlm-select-item value="apple">Apple</hlm-select-item>
      </hlm-select-content>
    </hlm-select>
  `,
})
class Host {
  readonly value = signal<string | null>(null);
  readonly many = signal<string[]>([]);
  readonly label = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
}

async function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const open = async (trigger = el.querySelector<HTMLButtonElement>('button')!) => {
    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const find = (q: string) => document.querySelector<HTMLElement>(q)!;
  const option = (text: string) =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.textContent!.includes(text),
    )!;
  const pick = async (text: string) => {
    option(text).click();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { fixture, host: fixture.componentInstance, el, open, find, option, pick };
}

describe('HlmSelectPlaceholder', () => {
  it('shows until something is picked', async () => {
    const { fixture, host, el } = await render();
    const placeholder = el.querySelector<HTMLElement>('[data-slot="select-placeholder"]')!;
    expect(placeholder.classList).toContain('test-extra');
    expect(placeholder.hasAttribute('data-hidden')).toBe(false);
    host.many.set(['pear']);
    fixture.detectChanges();
    expect(placeholder.hasAttribute('data-hidden')).toBe(true);
  });
});
