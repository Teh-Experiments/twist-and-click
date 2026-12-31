import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmDropdownMenu,
  HlmDropdownMenuCheckboxIndicator,
  HlmDropdownMenuGroup,
  HlmDropdownMenuImports,
  HlmDropdownMenuItemSubIndicator,
  HlmDropdownMenuLabel,
  HlmDropdownMenuRadioIndicator,
  HlmDropdownMenuSeparator,
  HlmDropdownMenuShortcut,
  HlmDropdownMenuSub,
  HlmDropdownMenuSubTrigger,
  HlmDropdownMenuTrigger,
  injectHlmDropdownMenuConfig,
  provideHlmDropdownMenuConfig,
} from './index';

@Component({
  imports: [
    HlmDropdownMenuCheckboxIndicator,
    HlmDropdownMenuGroup,
    HlmDropdownMenuItemSubIndicator,
    HlmDropdownMenuLabel,
    HlmDropdownMenuRadioIndicator,
    HlmDropdownMenuSeparator,
    HlmDropdownMenuShortcut,
    HlmDropdownMenuSubTrigger,
    HlmDropdownMenuSub,
    HlmDropdownMenuTrigger,
    HlmDropdownMenu,
  ],
  template: `
    <hlm-dropdown-menu-checkbox-indicator class="mine"></hlm-dropdown-menu-checkbox-indicator>
    <div hlmDropdownMenuGroup class="mine"></div>
    <hlm-dropdown-menu-item-sub-indicator class="mine"></hlm-dropdown-menu-item-sub-indicator>
    <div hlmDropdownMenuLabel class="mine"></div>
    <hlm-dropdown-menu-radio-indicator class="mine"></hlm-dropdown-menu-radio-indicator>
    <div hlmDropdownMenuSeparator class="mine"></div>
    <div hlmDropdownMenuShortcut class="mine"></div>
    <div hlmDropdownMenuSubTrigger class="mine"></div>
    <div hlmDropdownMenuSub class="mine"></div>
    <div hlmDropdownMenuTrigger class="mine"></div>
    <div hlmDropdownMenu class="mine"></div>
  `,
})
class Parts {}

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

describe('HlmDropdownMenu', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'dropdown-menu-checkbox-item-indicator',
      'dropdown-menu-group',
      null,
      'dropdown-menu-label',
      'dropdown-menu-radio-item-indicator',
      'dropdown-menu-separator',
      'dropdown-menu-shortcut',
      'dropdown-menu-sub-trigger',
      'dropdown-menu-sub',
      'dropdown-menu-trigger',
      'dropdown-menu',
    ]);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });

  it('HlmDropdownMenuCheckboxCdk keeps the menu open when a checkbox row is picked', () => {
    const { fixture, host, item } = render();
    item('Bold').click();
    fixture.detectChanges();
    expect(host.bold()).toBe(true);
    expect(item('Bold').isConnected).toBe(true);
  });

  it('HlmDropdownMenuCheckbox is a row that ticks on and off', () => {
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

  it('HlmDropdownMenuFocusOnHover moves focus to the row under the pointer, but not to a disabled one', () => {
    const { item } = render();
    item('Bold').dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.activeElement).toBe(item('Bold'));
    item('Locked').dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.activeElement).toBe(item('Bold'));
  });

  it('HlmDropdownMenuItem is a menu row that runs its action, unless it is disabled', () => {
    const { fixture, host, item } = render();
    const edit = item('Edit');
    expect(edit.getAttribute('role')).toBe('menuitem');
    expect(edit.getAttribute('data-variant')).toBe('destructive');
    expect(edit.hasAttribute('data-inset')).toBe(true);
    expect(edit.classList).toContain('test-extra');
    edit.click();
    expect(host.picked).toBe('edit');
    const locked = item('Locked');
    expect(locked.disabled).toBe(true);
    expect(locked.hasAttribute('data-disabled')).toBe(true);
    fixture.detectChanges();
  });

  it('HlmDropdownMenuRadioCdk keeps the menu open when a radio row is picked', () => {
    const { fixture, host, item } = render();
    item('Large').click();
    fixture.detectChanges();
    expect(host.size()).toBe('l');
    expect(item('Large').isConnected).toBe(true);
  });

  it('HlmDropdownMenuRadio is one choice among its siblings', () => {
    const { fixture, item } = render();
    const small = item('Small');
    const large = item('Large');
    expect(small.getAttribute('role')).toBe('menuitemradio');
    expect(small.hasAttribute('data-checked')).toBe(true);
    large.click();
    fixture.detectChanges();
    expect(large.hasAttribute('data-checked')).toBe(true);
    expect(small.hasAttribute('data-checked')).toBe(false);
  });

  it('dropdown menu config opens below, from the start edge, by default', () => {
    expect(TestBed.runInInjectionContext(injectHlmDropdownMenuConfig)).toEqual({
      align: 'start',
      side: 'bottom',
    });
  });

  it('dropdown menu config takes what a provider sets, keeping the rest', () => {
    TestBed.configureTestingModule({ providers: [provideHlmDropdownMenuConfig({ side: 'top' })] });
    expect(TestBed.runInInjectionContext(injectHlmDropdownMenuConfig)).toEqual({
      align: 'start',
      side: 'top',
    });
  });
});
