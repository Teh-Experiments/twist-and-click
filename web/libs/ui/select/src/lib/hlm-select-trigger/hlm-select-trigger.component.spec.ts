import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSelectImports } from '../../index';

@Component({
  imports: [HlmSelectImports],
  template: `
    <hlm-select [value]="value()" (valueChange)="value.set($event ?? null)" [itemToString]="label">
      <hlm-select-trigger class="test-extra" size="sm" buttonId="fruit">
        <hlm-select-value placeholder="Pick one" class="test-extra" />
      </hlm-select-trigger>
      <hlm-select-content *hlmSelectPortal [showScroll]="true" class="test-extra">
        <hlm-select-group class="test-extra">
          <hlm-select-label class="test-extra">Fruit</hlm-select-label>
          <hlm-select-item value="apple" class="test-extra">Apple</hlm-select-item>
          <hlm-select-separator class="test-extra" />
          <hlm-select-item value="pear">Pear</hlm-select-item>
          <hlm-select-item value="plum" disabled>Plum</hlm-select-item>
        </hlm-select-group>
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

describe('HlmSelectTrigger', () => {
  it('is the combobox button, in the size, id and classes it is given', async () => {
    const { el, open } = await render();
    const button = el.querySelector<HTMLButtonElement>('[data-slot="select-trigger"]')!;
    expect(button.getAttribute('role')).toBe('combobox');
    expect(button.id).toBe('fruit');
    expect(button.getAttribute('data-size')).toBe('sm');
    expect(button.classList).toContain('test-extra');
    expect(button.querySelector('ng-icon')).not.toBeNull();
    await open(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });
});
