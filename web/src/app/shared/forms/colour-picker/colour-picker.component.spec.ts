import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { disabled, form, FormField } from '@angular/forms/signals';
import { provideTestApp } from '../../../../testing/providers';
import { COLOUR_PALETTE } from './colour-palette.config';
import { ColourPickerComponent } from './colour-picker.component';

@Component({
  imports: [ColourPickerComponent, FormField],
  template: ` <app-colour-picker aria-label="Colour" [formField]="f.colour" [auto]="auto()" /> `,
})
class Host {
  readonly model = signal<{ colour: string | null }>({ colour: null });
  readonly off = signal(false);
  readonly f = form(this.model, (p) => disabled(p.colour, () => this.off()));
  readonly auto = signal<string | null>('oklch(0.66 0.14 200)');
}

async function render(colour: string | null = null) {
  TestBed.configureTestingModule({ providers: provideTestApp() });
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.model.set({ colour });
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(id: string) => el.querySelector<T>(`[data-testid="${id}"]`)!;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { fixture, host: fixture.componentInstance, el, q, settle };
}

const checked = (el: HTMLElement) =>
  [...el.querySelectorAll('[role="radio"][aria-checked="true"]')].map(
    (b) => b.getAttribute('data-testid') + ':' + (b.getAttribute('aria-label') ?? ''),
  );

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('ColourPickerComponent', () => {
  it('starts on automatic, showing the automatic colour on its button and the sample', async () => {
    const { el, q } = await render();
    expect(el.querySelector('[role="radiogroup"]')!.getAttribute('aria-label')).toBe('Colour');
    expect(checked(el)).toEqual(['colour-auto:']);
    expect(q('colour-auto').querySelector('span')!.style.background).toContain('oklch');
    expect(q('colour-sample').style.getPropertyValue('--tint')).toBe('oklch(0.66 0.14 200)');
    expect(q('colour-name').textContent!.trim()).toBe('colours.autoHelp');
    expect(q<HTMLInputElement>('colour-code').value).toBe('');
    expect(el.querySelectorAll('[data-testid="colour-swatch"]')).toHaveLength(
      COLOUR_PALETTE.length,
    );
  });

  it('without an automatic colour, draws a dashed button and samples a palette colour', async () => {
    const { host, q, settle } = await render();
    host.auto.set(null);
    await settle();
    expect(q('colour-auto').querySelector('span')!.className).toContain('border-dashed');
    expect(q('colour-sample').style.getPropertyValue('--tint')).toBe(COLOUR_PALETTE[9].value);
  });

  it('picks a ready-made colour, then back to automatic', async () => {
    const { el, host, q, settle } = await render();
    const green = [...el.querySelectorAll<HTMLButtonElement>('[data-testid="colour-swatch"]')].find(
      (b) => b.getAttribute('aria-label') === 'colours.green',
    )!;
    green.click();
    await settle();
    expect(host.model().colour).toBe('#6ba547');
    expect(checked(el)).toEqual(['colour-swatch:colours.green']);
    expect(q('colour-name').textContent!.trim()).toBe('colours.green');
    expect(q<HTMLInputElement>('colour-code').value).toBe('#6ba547');
    q<HTMLButtonElement>('colour-auto').click();
    await settle();
    expect(host.model().colour).toBeNull();
  });

  it("takes a school's own colour from the browser's picker, in lower case", async () => {
    const { el, host, q, settle } = await render();
    type(q<HTMLInputElement>('colour-custom'), '#AB12CD');
    await settle();
    expect(host.model().colour).toBe('#ab12cd');
    expect(checked(el)).toEqual(['colour-custom:colours.custom']);
    expect(q('colour-name').textContent!.trim()).toBe('colours.customName');
    expect(q('colour-custom').parentElement!.style.background).toBeTruthy();
  });

  it('takes a typed code once it is whole, with or without #; empty is automatic', async () => {
    const { host, q, settle } = await render('#6ba547');
    const code = q<HTMLInputElement>('colour-code');
    type(code, '#12');
    await settle();
    expect(host.model().colour).toBe('#6ba547');
    type(code, '0F766E');
    await settle();
    expect(host.model().colour).toBe('#0f766e');
    type(code, '  ');
    await settle();
    expect(host.model().colour).toBeNull();
  });

  it('changes nothing while disabled', async () => {
    const { host, q, settle } = await render('#6ba547');
    host.off.set(true);
    await settle();
    expect(q<HTMLButtonElement>('colour-auto').disabled).toBe(true);
    // A click that reaches the component anyway (the button is disabled).
    q<HTMLButtonElement>('colour-auto').disabled = false;
    q<HTMLButtonElement>('colour-auto').click();
    await settle();
    expect(host.model().colour).toBe('#6ba547');
  });

  it('marks the field touched when focus leaves it', async () => {
    const { el, host } = await render();
    el.querySelector('app-colour-picker')!.dispatchEvent(new FocusEvent('focusout'));
    expect(host.f.colour().touched()).toBe(true);
  });
});
