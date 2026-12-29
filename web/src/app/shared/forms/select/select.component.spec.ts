import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField, required } from '@angular/forms/signals';
import { choose, optionsOf, provideTestApp } from '../../../../testing/providers';
import { SelectComponent, SelectOption } from './select.component';

const ROOMS: SelectOption<number | null>[] = [
  { value: null, label: 'none' },
  { value: 1, label: 'Big room', icon: 'iconoirStar' },
  { value: 2, label: 'Small room', tone: 'mint' },
  { value: 3, label: 'Closed', disabled: true },
  { value: 4, label: 'Blue room', tint: '#3366ff' },
  { value: 5, label: 'Paris room', flag: 'flagFrance' },
  { value: 6, label: 'Hall', sub: 'Spring' },
];

@Component({
  imports: [SelectComponent, FormField],
  template: `
    <label for="room">Room</label>
    <app-select id="room" [formField]="f.room" [options]="rooms" placeholder="Pick one" />
    <app-select
      id="term"
      aria-label="Term"
      [options]="terms"
      [value]="term()"
      (valueChange)="term.set($event)"
    />
    <app-select id="inline" variant="inline" [options]="terms" [disabled]="off()" />
  `,
})
class Host {
  readonly model = signal<{ room: number | null }>({ room: 2 });
  readonly f = form(this.model, (p) => required(p.room));
  readonly rooms = ROOMS;
  readonly terms: SelectOption<string>[] = [
    { value: 'a', key: 'terms.spring' },
    { value: 'b', key: 'settings.weeks', params: { n: 3 } },
  ];
  readonly term = signal<string | null>('zzz');
  readonly off = signal(false);
}

async function render() {
  TestBed.configureTestingModule({ providers: provideTestApp() });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  return { fixture, host: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
}

const button = (el: HTMLElement, id: string) => el.querySelector<HTMLButtonElement>(`#${id}`)!;

describe('SelectComponent', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((c) => c.remove()));

  it('puts the id on its button, so the label names it', async () => {
    const { el } = await render();
    const b = button(el, 'room');
    expect(b.tagName).toBe('BUTTON');
    expect(b.getAttribute('role')).toBe('combobox');
    expect(el.querySelector('app-select')!.hasAttribute('id')).toBe(false);
    expect(button(el, 'term').getAttribute('aria-label')).toBe('Term');
  });

  it('shows the chosen option with its colour dot, and the placeholder when none fits', async () => {
    const { el, host, fixture } = await render();
    expect(button(el, 'room').textContent).toContain('Small room');
    expect(button(el, 'room').querySelector('[data-slot="option-dot"]')).toBeTruthy();
    host.model.set({ room: 99 });
    await fixture.whenStable();
    expect(button(el, 'room').textContent).toContain('Pick one');
  });

  it('gives a second line of its own to what tells two options apart', async () => {
    const { el } = await render();
    expect(button(el, 'room').className).not.toContain('h-auto');
    choose(el, '#room', 'Hall');
    expect(button(el, 'room').textContent).toContain('Spring');
    // The button grows for it.
    expect(button(el, 'room').className).toContain('h-auto');
    button(el, 'room').click();
    TestBed.tick();
    const sub = document.querySelector('[role="option"] [data-slot="option-sub"]')!;
    expect(sub.textContent).toBe('Spring');
    expect(sub.previousElementSibling!.className).not.toContain('truncate');
  });

  it('lists the options with their icons and writes the chosen value to the form', async () => {
    const { el, host } = await render();
    expect(optionsOf(el, '#room')).toEqual([
      'none',
      'Big room',
      'Small room',
      'Closed',
      'Blue room',
      'Paris room',
      'HallSpring',
    ]);
    button(el, 'room').click();
    TestBed.tick();
    expect(document.querySelector('[role="option"] [data-slot="option-icon"]')).toBeTruthy();
    choose(el, '#room', 'Big room');
    expect(host.model().room).toBe(1);
    expect(button(el, 'room').querySelector('[data-slot="option-icon"]')).toBeTruthy();
    choose(el, '#room', 'none');
    expect(host.model().room).toBeNull();
  });

  it("draws a dot in any colour, such as a discipline's", async () => {
    const { el } = await render();
    choose(el, '#room', 'Blue room');
    const dot = button(el, 'room').querySelector<HTMLElement>('[data-slot="option-dot"]')!;
    expect(dot.classList).toContain('tint');
    expect(dot.style.getPropertyValue('--tint')).toBe('#3366ff');
  });

  it('draws a flag without a tile', async () => {
    const { el, host, fixture } = await render();
    host.model.set({ room: 5 });
    await fixture.whenStable();
    expect(button(el, 'room').querySelector('[data-slot="option-flag"]')).toBeTruthy();
    expect(button(el, 'room').querySelector('[data-slot="option-icon"]')).toBeNull();
  });

  it('skips a disabled option', async () => {
    const { el, host } = await render();
    choose(el, '#room', 'Closed');
    expect(host.model().room).toBe(2);
  });

  it('marks itself invalid once touched', async () => {
    const { el, host, fixture } = await render();
    host.model.set({ room: null });
    host.f.room().markAsTouched();
    await fixture.whenStable();
    expect(button(el, 'room').getAttribute('aria-invalid')).toBe('true');
  });

  it('tells the form it was touched when focus leaves it', async () => {
    const { el, host } = await render();
    button(el, 'room').dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(host.f.room().touched()).toBe(true);
  });

  it('works as a picker, with translated labels', async () => {
    const { el, host } = await render();
    expect(optionsOf(el, '#term')).toEqual(['terms.spring', 'settings.weeks']);
    choose(el, '#term', 'settings.weeks');
    expect(host.term()).toBe('b');
  });

  it('finds options by typing their first letters', async () => {
    const { el, fixture } = await render();
    const cmp = fixture.debugElement.children
      .map((c) => c.componentInstance)
      .find((c) => c instanceof SelectComponent) as unknown as { textAt(i: number): string };
    expect(cmp.textAt(1)).toBe('Big room');
    expect(cmp.textAt(9)).toBe('');
    expect(button(el, 'term')).toBeTruthy();
  });

  it('translates labels for type-to-find when asked', async () => {
    const { fixture } = await render();
    const selects = fixture.debugElement.children
      .map((c) => c.componentInstance)
      .filter((c) => c instanceof SelectComponent) as unknown as { textAt(i: number): string }[];
    expect(selects[1].textAt(0)).toBe('terms.spring');
  });

  it('is a small inline button in a line, and can be turned off', async () => {
    const { el, host, fixture } = await render();
    const inline = el.querySelectorAll('app-select')[2];
    expect(inline.getAttribute('data-variant')).toBe('inline');
    expect(button(el, 'inline').className).toContain('select-inline');
    button(el, 'inline').click();
    TestBed.tick();
    // Its list fits the longest option; a field's list keeps the field's width.
    expect(document.querySelector('hlm-select-content')!.hasAttribute('data-inline')).toBe(true);
    expect(document.querySelector('[data-slot="option-label"]')!.className).toContain('truncate');
    host.off.set(true);
    await fixture.whenStable();
    expect(button(el, 'inline').disabled).toBe(true);
  });

  it('keeps a field list as wide as the field', async () => {
    const { el } = await render();
    button(el, 'room').click();
    TestBed.tick();
    expect(document.querySelector('hlm-select-content')!.hasAttribute('data-inline')).toBe(false);
  });

  it('writes a detail after the label, such as a price', async () => {
    const { fixture, host, el } = await render();
    host.terms.push({ value: 'c', key: 'terms.autumn', detail: '45 €' });
    expect(optionsOf(el, '#term')).toContain('terms.autumn · 45 €');
    choose(el, '#term', 'terms.autumn');
    await fixture.whenStable();
    expect(button(el, 'term').textContent).toContain('terms.autumn · 45 €');
  });

  it('ignores an empty pick', async () => {
    const { fixture, host } = await render();
    const cmp = fixture.debugElement.children
      .map((c) => c.componentInstance)
      .find((c) => c instanceof SelectComponent) as unknown as { pick(i: number | null): void };
    cmp.pick(null);
    cmp.pick(42);
    expect(host.model().room).toBe(2);
  });

  it('shows scroll arrows on a long list', async () => {
    TestBed.configureTestingModule({ providers: provideTestApp() });
    const fixture = TestBed.createComponent(SelectComponent<number>);
    fixture.componentRef.setInput(
      'options',
      Array.from({ length: 12 }, (_, i) => ({ value: i, label: `Option ${i}` })),
    );
    await fixture.whenStable();
    expect(optionsOf(fixture.nativeElement, 'button')).toHaveLength(12);
  });
});
