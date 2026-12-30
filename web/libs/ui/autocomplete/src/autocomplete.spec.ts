import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAutocompleteImports } from './index';

const STYLES = ['Lindy hop', 'Balboa', 'Blues'];

@Component({
  imports: [HlmAutocompleteImports],
  template: `
    <hlm-autocomplete
      [value]="value()"
      (valueChange)="value.set($event ?? null)"
      [search]="search()"
      (searchChange)="search.set($event)"
    >
      <hlm-autocomplete-input
        placeholder="Find a style"
        inputId="style"
        class="test-extra"
        showClear
      />
      <hlm-autocomplete-content *hlmAutocompletePortal class="test-extra">
        <hlm-autocomplete-status class="test-extra"
          >{{ shown().length }} styles</hlm-autocomplete-status
        >
        <hlm-autocomplete-empty class="test-extra">No styles</hlm-autocomplete-empty>
        <div hlmAutocompleteList aria-label="Styles" class="test-extra">
          <div hlmAutocompleteGroup class="test-extra">
            <div hlmAutocompleteLabel class="test-extra">Swing</div>
            @for (s of shown(); track s) {
              <hlm-autocomplete-item [value]="s" class="test-extra" [disabled]="s === 'Balboa'">{{
                s
              }}</hlm-autocomplete-item>
            }
          </div>
          <div hlmAutocompleteSeparator class="test-extra"></div>
        </div>
      </hlm-autocomplete-content>
    </hlm-autocomplete>
    <hlm-autocomplete-search>
      <hlm-autocomplete-input [showSearch]="false" />
    </hlm-autocomplete-search>
  `,
})
class Host {
  readonly value = signal<string | null>(null);
  readonly search = signal('');
  readonly shown = computed(() =>
    STYLES.filter((s) => s.toLowerCase().includes(this.search().toLowerCase())),
  );
}

async function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const input = el.querySelector<HTMLInputElement>('input#style')!;
  const type = async (text: string) => {
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const find = (q: string) => document.querySelector<HTMLElement>(q)!;
  const option = (text: string) =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.textContent!.includes(text),
    )!;
  return { fixture, host: fixture.componentInstance, el, input, type, find, option };
}

describe('HlmAutocomplete', () => {
  it('HlmAutocompleteContent is the floating panel of options', async () => {
    const { type, find } = await render();
    await type('l');
    const panel = find('hlm-autocomplete-content');
    expect(panel.classList).toContain('bg-popover');
    expect(panel.classList).toContain('test-extra');
  });

  it('HlmAutocompleteEmpty is the muted note shown when nothing matches', async () => {
    const { type, find } = await render();
    await type('zzz');
    const empty = find('[data-slot="autocomplete-empty"]');
    expect(empty.textContent).toBe('No styles');
    expect(empty.classList).toContain('group-data-empty/autocomplete-content:flex');
    expect(empty.classList).toContain('test-extra');
  });

  it('HlmAutocompleteGroup groups options under the label that names it', async () => {
    const { type, find } = await render();
    await type('l');
    const group = find('[data-slot="autocomplete-group"]');
    expect(group.getAttribute('role')).toBe('group');
    expect(group.classList).toContain('test-extra');
    expect(group.getAttribute('aria-labelledby')).toBe(find('[data-slot="autocomplete-label"]').id);
  });

  it('HlmAutocompleteInput is the text box with a search icon and, when asked, a clear button', async () => {
    const { fixture, host, el, input, type } = await render();
    expect(input.placeholder).toBe('Find a style');
    expect(input.getAttribute('autocomplete')).toBe('off');
    const [first, second] = el.querySelectorAll<HTMLElement>('hlm-autocomplete-input');
    expect(first.classList).toContain('test-extra');
    expect(first.querySelector('ng-icon[name="iconoirSearch"]')).not.toBeNull();
    expect(second.querySelector('ng-icon[name="iconoirSearch"]')).toBeNull();
    await type('blu');
    const clear = first.querySelector<HTMLButtonElement>('[data-slot="autocomplete-clear"]')!;
    clear.click();
    fixture.detectChanges();
    expect(host.search()).toBe('');
  });

  it('HlmAutocompleteItem is an option with a tick once picked, and a disabled one cannot be picked', async () => {
    const { fixture, host, type, option } = await render();
    await type('l');
    const lindy = option('Lindy hop');
    expect(lindy.getAttribute('data-slot')).toBe('autocomplete-item');
    expect(lindy.classList).toContain('test-extra');
    expect(option('Balboa').hasAttribute('data-disabled')).toBe(true);
    option('Balboa').click();
    fixture.detectChanges();
    expect(host.value()).toBeNull();
    lindy.click();
    fixture.detectChanges();
    await type('l');
    expect(option('Lindy hop').querySelector('ng-icon')).not.toBeNull();
  });

  it('HlmAutocompleteLabel is the small muted heading of a group', async () => {
    const { type, find } = await render();
    await type('l');
    const label = find('[data-slot="autocomplete-label"]');
    expect(label.textContent).toBe('Swing');
    expect(label.classList).toContain('text-muted-foreground');
    expect(label.classList).toContain('test-extra');
  });

  it('HlmAutocompleteList is the listbox that holds the options', async () => {
    const { type, find } = await render();
    await type('l');
    const list = find('[data-slot="autocomplete-list"]');
    expect(list.getAttribute('role')).toBe('listbox');
    expect(list.getAttribute('aria-label')).toBe('Styles');
    expect(list.classList).toContain('test-extra');
  });

  it('HlmAutocompletePortal renders the options in an overlay once the user types', async () => {
    const { type } = await render();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    await type('l');
    expect(document.querySelector('.cdk-overlay-container [role="listbox"]')).not.toBeNull();
  });

  it('HlmAutocompleteSearch is a search box without a picked value', async () => {
    const { el } = await render();
    const boxes = el.querySelectorAll<HTMLElement>('[data-slot="autocomplete"]');
    expect(boxes).toHaveLength(2);
    expect(boxes[1].classList).toContain('block');
    expect(boxes[1].querySelector('input')).not.toBeNull();
  });

  it('HlmAutocompleteSeparator is a thin line between groups', async () => {
    const { type, find } = await render();
    await type('l');
    const line = find('[data-slot="autocomplete-separator"]');
    expect(line.getAttribute('role')).toBe('separator');
    expect(line.classList).toContain('h-px');
    expect(line.classList).toContain('test-extra');
  });

  it('HlmAutocompleteStatus is a centred status line in the panel', async () => {
    const { type, find } = await render();
    await type('l');
    const status = find('[data-slot="autocomplete-status"]');
    expect(status.textContent).toContain('3 styles');
    expect(status.classList).toContain('justify-center');
    expect(status.classList).toContain('test-extra');
  });

  it('HlmAutocomplete searches as the user types and holds the picked option', async () => {
    const { fixture, host, el, type, option } = await render();
    expect(el.querySelector('[data-slot="autocomplete"]')!.classList).toContain('block');
    await type('b');
    expect(host.search()).toBe('b');
    option('Blues').click();
    fixture.detectChanges();
    expect(host.value()).toBe('Blues');
  });
});
