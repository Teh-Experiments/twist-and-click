import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { choose, optionsOf, provideTestApp } from '../../../../testing/providers';
import { SelectOption } from '../select/select.component';
import { MultiSelectComponent } from './multi-select.component';

@Component({
  imports: [MultiSelectComponent],
  template: `
    <app-multi-select
      id="styles"
      aria-label="Styles"
      placeholder="All styles"
      [options]="styles"
      [value]="chosen()"
      (valueChange)="chosen.set($event)"
    />
  `,
})
class Host {
  readonly styles: SelectOption<number>[] = [
    { value: 1, label: 'Lindy hop', tint: '#3366ff' },
    { value: 2, key: 'styles.solo', tone: 'mint' },
    { value: 3, label: 'Balboa' },
    { value: 4, label: 'Closed', disabled: true },
  ];
  readonly chosen = signal<number[]>([]);
}

async function render() {
  TestBed.configureTestingModule({ providers: provideTestApp() });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, host: fixture.componentInstance, el, button: el.querySelector('button')! };
}

describe('MultiSelectComponent', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((c) => c.remove()));

  it('puts the id and name on its button and shows the placeholder when nothing is chosen', async () => {
    const { el, button } = await render();
    expect(button.id).toBe('styles');
    expect(button.getAttribute('aria-label')).toBe('Styles');
    expect(el.querySelector('app-multi-select')!.hasAttribute('id')).toBe(false);
    expect(button.textContent).toContain('All styles');
    expect(optionsOf(el, '#styles')).toEqual(['Lindy hop', 'styles.solo', 'Balboa', 'Closed']);
  });

  it('turns options on and off, keeping the options order, and shows them with their dots', async () => {
    const { el, host, fixture, button } = await render();
    choose(el, '#styles', 'Balboa');
    choose(el, '#styles', 'Lindy hop');
    expect(host.chosen()).toEqual([1, 3]);
    await fixture.whenStable();
    expect(button.textContent).toContain('Lindy hop, Balboa');
    const dot = button.querySelector<HTMLElement>('[data-slot="option-dot"]')!;
    expect(dot.style.getPropertyValue('--tint')).toBe('#3366ff');

    choose(el, '#styles', 'styles.solo');
    choose(el, '#styles', 'Lindy hop');
    expect(host.chosen()).toEqual([2, 3]);
    await fixture.whenStable();
    expect(button.textContent).toContain('styles.solo, Balboa');
    expect(button.querySelectorAll('[data-slot="option-dot"]').length).toBe(1);
  });

  it('skips a disabled option', async () => {
    const { el, host } = await render();
    choose(el, '#styles', 'Closed');
    expect(host.chosen()).toEqual([]);
  });

  it('follows a value set from outside, ignoring values it has no option for', async () => {
    const { host, fixture, button } = await render();
    host.chosen.set([3, 99]);
    await fixture.whenStable();
    expect(button.textContent).toContain('Balboa');
    expect(button.textContent).not.toContain('All styles');
  });
});
