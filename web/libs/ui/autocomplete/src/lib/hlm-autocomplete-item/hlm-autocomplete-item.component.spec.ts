import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAutocompleteImports } from '../../index';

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

describe('HlmAutocompleteItem', () => {
  it('is an option with a tick once picked, and a disabled one cannot be picked', async () => {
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
});
