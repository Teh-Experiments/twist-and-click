import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSelectImports } from './index';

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
class MultipleHost {
  readonly value = signal<string | null>(null);
  readonly many = signal<string[]>([]);
  readonly label = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
}

async function renderMultiple() {
  const fixture = TestBed.createComponent(MultipleHost);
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

describe('HlmSelect', () => {
  it('HlmSelectContent is the list panel, with scroll arrows when asked', async () => {
    const { open, find } = await render();
    await open();
    const content = find('hlm-select-content');
    expect(content.classList).toContain('test-extra');
    expect(content.querySelector('[role="listbox"]')!.classList).toContain('flex-col');
    expect(content.querySelector('hlm-select-scroll-up')).not.toBeNull();
    expect(content.querySelector('hlm-select-scroll-down')).not.toBeNull();
  });

  it('HlmSelectGroup groups options under the label that names it', async () => {
    const { open, find } = await render();
    await open();
    const group = find('[data-slot="select-group"]');
    expect(group.getAttribute('role')).toBe('group');
    expect(group.classList).toContain('test-extra');
    expect(group.getAttribute('aria-labelledby')).toBe(find('[data-slot="select-label"]').id);
  });

  it('HlmSelectItem is an option with a tick once picked, and a disabled one cannot be picked', async () => {
    const { fixture, host, open, option, pick } = await render();
    host.value.set('apple');
    fixture.detectChanges();
    await open();
    const apple = option('Apple');
    expect(apple.getAttribute('data-slot')).toBe('select-item');
    expect(apple.classList).toContain('test-extra');
    expect(apple.querySelector('ng-icon')).not.toBeNull();
    expect(option('Pear').querySelector('ng-icon')).toBeNull();
    expect(option('Plum').hasAttribute('data-disabled')).toBe(true);
    await pick('Plum');
    expect(host.value()).toBe('apple');
  });

  it('HlmSelectLabel is the small muted heading of a group', async () => {
    const { open, find } = await render();
    await open();
    const label = find('[data-slot="select-label"]');
    expect(label.textContent).toBe('Fruit');
    expect(label.classList).toContain('text-muted-foreground');
    expect(label.classList).toContain('test-extra');
  });

  it('HlmSelectPortal renders the options in an overlay once the trigger is clicked', async () => {
    const { open, option } = await render();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    await open();
    expect(document.querySelector('.cdk-overlay-container [role="listbox"]')).not.toBeNull();
    expect(option('Apple')).toBeDefined();
  });

  it('HlmSelectScrollDown is a down arrow at the bottom of a long list', async () => {
    const { open, find } = await render();
    await open();
    const arrow = find('hlm-select-scroll-down');
    expect(arrow.getAttribute('aria-hidden')).toBe('true');
    expect(arrow.querySelector('ng-icon')!.getAttribute('name')).toBe('iconoirNavArrowDown');
    expect(arrow.classList).toContain('cursor-default');
  });

  it('HlmSelectScrollUp is an up arrow at the top of a long list', async () => {
    const { open, find } = await render();
    await open();
    const arrow = find('hlm-select-scroll-up');
    expect(arrow.getAttribute('aria-hidden')).toBe('true');
    expect(arrow.querySelector('ng-icon')!.getAttribute('name')).toBe('iconoirNavArrowUp');
    expect(arrow.classList).toContain('cursor-default');
  });

  it('HlmSelectSeparator is a thin line between options', async () => {
    const { open, find } = await render();
    await open();
    const line = find('[data-slot="select-separator"]');
    expect(line.getAttribute('role')).toBe('separator');
    expect(line.classList).toContain('h-px');
    expect(line.classList).toContain('test-extra');
  });

  it('HlmSelectTrigger is the combobox button, in the size, id and classes it is given', async () => {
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

  it('HlmSelectValue shows the placeholder, then the label of the picked option', async () => {
    const { fixture, host, el } = await render();
    const value = el.querySelector<HTMLElement>('hlm-select-value')!;
    expect(value.textContent).toBe('Pick one');
    expect(value.classList).toContain('test-extra');
    expect(value.getAttribute('data-slot')).toBe('select-value');
    host.value.set('pear');
    fixture.detectChanges();
    expect(value.textContent).toBe('Pear');
  });

  it('HlmSelect holds the picked value and says when it changes', async () => {
    const { host, el, open, pick } = await render();
    expect(el.querySelector('[data-slot="select"]')!.classList).toContain('block');
    await open();
    await pick('Pear');
    expect(host.value()).toBe('pear');
  });

  it('HlmSelectMultiple holds several picked values', async () => {
    const { host, open, pick } = await renderMultiple();
    await open();
    await pick('Apple');
    await pick('Pear');
    expect(host.many()).toEqual(['apple', 'pear']);
  });

  it('HlmSelectPlaceholder shows until something is picked', async () => {
    const { fixture, host, el } = await renderMultiple();
    const placeholder = el.querySelector<HTMLElement>('[data-slot="select-placeholder"]')!;
    expect(placeholder.classList).toContain('test-extra');
    expect(placeholder.hasAttribute('data-hidden')).toBe(false);
    host.many.set(['pear']);
    fixture.detectChanges();
    expect(placeholder.hasAttribute('data-hidden')).toBe(true);
  });

  it('HlmSelectValueTemplate draws the picked value with its own template', async () => {
    const { fixture, host, el } = await renderMultiple();
    expect(el.querySelector('.picked')).toBeNull();
    host.value.set('apple');
    fixture.detectChanges();
    expect(el.querySelector('.picked')!.textContent).toBe('Apple');
  });

  it('HlmSelectValuesContent lays the picked values out in a row', async () => {
    const { el } = await renderMultiple();
    const row = el.querySelector<HTMLElement>('hlm-select-values-content')!;
    expect(row.classList).toContain('flex');
    expect(row.classList).toContain('test-extra');
  });

  it('HlmSelectValues draws its template with the picked values, and nothing without any', async () => {
    const { fixture, host, el } = await renderMultiple();
    expect(el.querySelector('.chip')).toBeNull();
    host.many.set(['apple', 'pear']);
    fixture.detectChanges();
    expect([...el.querySelectorAll('.chip')].map((c) => c.textContent)).toEqual(['Apple', 'Pear']);
  });
});
