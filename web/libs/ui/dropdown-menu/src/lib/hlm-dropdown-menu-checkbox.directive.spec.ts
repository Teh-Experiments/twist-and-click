import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDropdownMenuImports } from '../index';

@Component({
  imports: [HlmDropdownMenuImports],
  template: `
    <hlm-dropdown-menu>
      <button
        hlmDropdownMenuItem
        class="test-extra"
        variant="destructive"
        inset
        (triggered)="picked = 'edit'"
      >
        Edit
      </button>
      <button hlmDropdownMenuItem disabled>Locked</button>
      <button hlmDropdownMenuCheckbox [checked]="bold()" (triggered)="bold.set(!bold())">
        <hlm-dropdown-menu-checkbox-indicator />Bold
      </button>
      <button hlmDropdownMenuRadio [checked]="size() === 's'" (triggered)="size.set('s')">
        <hlm-dropdown-menu-radio-indicator />Small
      </button>
      <button hlmDropdownMenuRadio [checked]="size() === 'l'" (triggered)="size.set('l')">
        <hlm-dropdown-menu-radio-indicator />Large
      </button>
    </hlm-dropdown-menu>
  `,
})
class Host {
  readonly bold = signal(false);
  readonly size = signal('s');
  picked = '';
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const item = (text: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(text),
    )!;
  return { fixture, host: fixture.componentInstance, item };
}

describe('HlmDropdownMenuCheckbox', () => {
  it('is a row that ticks on and off', () => {
    const { fixture, item } = render();
    const bold = item('Bold');
    expect(bold.getAttribute('role')).toBe('menuitemcheckbox');
    expect(bold.getAttribute('data-slot')).toBe('dropdown-menu-checkbox-item');
    expect(bold.hasAttribute('data-checked')).toBe(false);
    bold.click();
    fixture.detectChanges();
    expect(bold.hasAttribute('data-checked')).toBe(true);
    expect(bold.getAttribute('aria-checked')).toBe('true');
  });
});
