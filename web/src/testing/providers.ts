import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ApplicationRef, EnvironmentProviders, Provider, Signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { provideIcons } from '@ng-icons/core';
import { APP_ICONS } from '../app/core/icons.config';
import { REMOVED } from '../app/shared/dialog-action.utils';
import { DialogService } from '../app/shared/dialog.service';
import { NotifyService } from '../app/core/notify.service';

/**
 * What most component tests need: the router, HTTP (answered by
 * HttpTestingController), translations without files (a key renders as
 * itself) and the icons.
 */
export function provideTestApp(): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter([]),
    provideHttpClient(),
    provideHttpClientTesting(),
    provideTranslateService({ fallbackLang: 'es' }),
    provideIcons(APP_ICONS),
  ];
}

/** A stand-in for a service: every listed method is a vi.fn(). */
export type Mocked<T> = {
  [K in keyof T]: T[K] extends (...args: never[]) => unknown
    ? ReturnType<typeof vi.fn> & T[K]
    : T[K];
};

/**
 * What a test may give for each member of a service: for a method, a function
 * like it or just what it answers; for anything else, a value of its type.
 */
export type StandIns<T> = {
  [K in keyof T]?: T[K] extends Signal<unknown>
    ? T[K]
    : T[K] extends (...args: infer A) => infer R
      ? ((...args: A) => R) | Awaited<R>
      : T[K];
};

/** What a method answers when the code under test doesn't read it. */
export const UNUSED = {} as never;

/** Replaces a service with an object of vi.fn() methods; returns the provider and the mock. */
export function mockService<T>(
  token: Type<T>,
  methods: StandIns<T> = {},
): { provider: Provider; mock: Mocked<T> } {
  const mock = { ...methods } as Record<string, unknown>;
  for (const key of Object.keys(mock)) {
    if (typeof mock[key] !== 'function') {
      const value = mock[key];
      mock[key] = vi.fn().mockResolvedValue(value);
    }
  }
  return { provider: { provide: token, useValue: mock }, mock: mock as Mocked<T> };
}

/** The names more than one of the services has. */
type InTwo<A, B, C, D> =
  (keyof A & keyof (B & C & D)) | (keyof B & keyof (C & D)) | (keyof C & keyof D);

/**
 * The same for a page that uses several services: one stand-in for all of
 * them, with their methods together. A name that two of them have doesn't
 * compile, since both would get the same answer: use mockService for those.
 */
export function mockServices<A, B, C = unknown, D = unknown>(
  tokens: [Type<A>, Type<B>, Type<C>?, Type<D>?],
  methods: NoInfer<
    StandIns<A> &
      StandIns<B> &
      StandIns<C> &
      StandIns<D> &
      Partial<Record<InTwo<A, B, C, D>, never>>
  >,
): { provider: Provider; mock: Mocked<A> & Mocked<B> & Mocked<C> & Mocked<D> } {
  const [first, ...others] = tokens as [Type<A>, ...Type<unknown>[]];
  const { provider, mock } = mockService<A>(first, methods);
  return {
    provider: [provider, others.map((token) => ({ provide: token, useValue: mock }))],
    mock: mock as Mocked<A> & Mocked<B> & Mocked<C> & Mocked<D>,
  };
}

/** A NotifyService whose toasts are recorded instead of shown. */
export function mockNotify() {
  return mockService(NotifyService, {
    success: vi.fn(),
    undoable: vi.fn(),
    sent: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    failed: vi.fn(),
    errorText: vi.fn(),
  });
}

/** The delete button of a form: what it does, as if it had been pressed. */
interface WithRemove {
  remove?: () => Promise<boolean>;
}

/**
 * A DialogService whose dialogs answer with the given results, in order.
 * REMOVED presses the delete button: what it asks takes the next result.
 */
export function mockDialogs(...results: unknown[]) {
  const queue = [...results];
  const open = vi.fn(async (_component: unknown, data?: WithRemove): Promise<unknown> => {
    const result = queue.shift();
    if (result !== REMOVED || !data?.remove) return result;
    return (await data.remove().catch(() => false)) ? REMOVED : undefined;
  });
  return mockService(DialogService, { open });
}

/**
 * Runs the save() of the form dialog a page opened, as if the manager had
 * filled it in with `value`, and resolves the dialog with what save returned.
 */
export function formDialogs(...values: unknown[]) {
  const queue = [...values];
  const open = vi.fn(
    async (_component: unknown, data: { save?: (v: unknown) => Promise<unknown> }) => {
      if (!queue.length) return undefined;
      const value = queue.shift();
      if (value === undefined || value === false) return value;
      if (value === true || !data.save) return true;
      return (await data.save(value)) ?? true;
    },
  );
  return mockService(DialogService, { open });
}

/** Providers to render a dialog component directly, outside a real dialog. */
export function provideDialog(data: object) {
  const ref = {
    open: true,
    close: vi.fn(),
    dismiss: vi.fn(),
    dialogId: 'test-dialog',
    initialOptions: {} as { disableClose?: boolean },
    state: () => 'open',
    registerDescription: vi.fn(),
    unregisterDescription: vi.fn(),
  };
  return {
    ref,
    providers: [
      { provide: DIALOG_DATA, useValue: data },
      { provide: BrnDialogRef, useValue: ref },
    ] as Provider[],
  };
}

/** Lets pending promises and change detection settle. */
export async function settle(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    await fixture.whenStable();
  }
}

/** Clicks the first button (or link) whose text contains `text`. */
export function clickButton(root: HTMLElement, text: string): HTMLElement {
  const el = findButton(root, text);
  el.click();
  return el;
}

export function findButton(root: HTMLElement, text: string): HTMLElement {
  const all = [
    ...root.querySelectorAll<HTMLElement>(
      'button, a, [role="button"], [role="menuitem"], [role="option"], [role="tab"]',
    ),
  ];
  const el = all.find(
    (b) => b.textContent?.includes(text) || b.getAttribute('aria-label')?.includes(text),
  );
  if (!el)
    throw new Error(
      `No button with "${text}". Buttons: ${all.map((b) => b.textContent?.trim()).join(' | ')}`,
    );
  return el;
}

/** Text of the whole fixture, with whitespace collapsed. */
export function textOf(root: HTMLElement): string {
  return (root.textContent ?? '').replace(/\s+/g, ' ');
}

/** Types into an input or textarea found by selector, as a user would. */
export function fill(root: HTMLElement, selector: string, value: string): void {
  const el = root.querySelector<HTMLInputElement>(selector);
  if (!el) throw new Error(`No field ${selector}`);
  el.value = value;
  el.dispatchEvent(new Event('input'));
}

/** Submits the first form. */
export function submit(root: HTMLElement): void {
  root.querySelector('form')!.dispatchEvent(new Event('submit'));
}

/**
 * Picks the first option whose text contains `text` in the <app-select>
 * found by selector (its id, which is on its button, or the element itself):
 * opens it, clicks the option and lets the page update.
 */
export function choose(root: HTMLElement, selector: string, text: string): void {
  const found = root.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`No select ${selector}`);
  const button = found.matches('button[role="combobox"]')
    ? found
    : found.querySelector<HTMLElement>('button[role="combobox"]');
  if (!button) throw new Error(`${selector} is not an <app-select>`);
  const app = TestBed.inject(ApplicationRef);
  if (button.getAttribute('aria-expanded') !== 'true') button.click();
  app.tick();
  const options = listOf(button);
  const option = options.find((o) => (o.textContent ?? '').replace(/\s+/g, ' ').includes(text));
  if (!option)
    throw new Error(
      `No option "${text}" in ${selector}. Options: ${options.map((o) => o.textContent?.trim()).join(' | ')}`,
    );
  option.click();
  app.tick();
}

/** The options of the open list of a dropdown button. */
function listOf(button: HTMLElement): HTMLElement[] {
  const list = document.getElementById(button.getAttribute('aria-controls') ?? '');
  return list ? [...list.querySelectorAll<HTMLElement>('[role="option"]')] : [];
}

/** The texts of the options of the <app-select> found by selector (opens and closes it). */
export function optionsOf(root: HTMLElement, selector: string): string[] {
  const found = root.querySelector<HTMLElement>(selector);
  const button = found?.matches('button[role="combobox"]')
    ? found
    : found?.querySelector<HTMLElement>('button[role="combobox"]');
  if (!button) throw new Error(`No select ${selector}`);
  const app = TestBed.inject(ApplicationRef);
  button.click();
  app.tick();
  const texts = listOf(button).map((o) => (o.textContent ?? '').replace(/\s+/g, ' ').trim());
  button.click();
  app.tick();
  return texts;
}

/** Renders a test host component and returns its fixture, element and instance. */
export function renderHost<T>(host: new () => T, configured = false) {
  if (!configured)
    TestBed.configureTestingModule({ imports: [host], providers: [provideTestApp()] });
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
}

/** An answer that comes when the test says so, for what happens while it is on its way. */
export function later<T = never>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
