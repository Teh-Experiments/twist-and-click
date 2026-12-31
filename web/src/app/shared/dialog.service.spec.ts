import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { Subject } from 'rxjs';
import {
  DialogService,
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from './dialog.service';
import { provideDialog } from '../../testing/providers';

@Component({ selector: 'app-probe', template: '' })
class Probe {
  readonly data = injectDialogData<{ name: string }>();
  readonly ref = injectDialogRef<boolean>();
}

const busy = signal(false);

@Component({ selector: 'app-saving', template: '<button [disabled]="held()">Cancel</button>' })
class Saving {
  readonly held = holdDialogWhile(busy);
}

describe('holdDialogWhile', () => {
  const pressEscape = () =>
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

  function show(sticky = false) {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    const closed = vi.fn();
    void TestBed.inject(DialogService).open(Saving, {}, 'md', sticky).then(closed);
    TestBed.tick();
    return { closed, cancel: document.querySelector<HTMLButtonElement>('app-saving button')! };
  }
  const settled = async () => {
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 20));
  };

  it('ignores Escape and Cancel until what the dialog is saving is done', async () => {
    busy.set(true);
    const { closed, cancel } = show();
    pressEscape();
    await settled();
    expect(closed).not.toHaveBeenCalled();
    expect(cancel.disabled).toBe(true);

    busy.set(false);
    TestBed.tick();
    expect(cancel.disabled).toBe(false);
    pressEscape();
    await settled();
    expect(closed).toHaveBeenCalled();
  });

  it('leaves a sticky dialog as it was', async () => {
    busy.set(false);
    const { closed } = show(true);
    pressEscape();
    await settled();
    expect(closed).not.toHaveBeenCalled();
  });
});

describe('DialogService', () => {
  it('opens a component with its data and waits for the result', async () => {
    const closed = new Subject<string | undefined>();
    const open = vi.fn(() => ({ closed$: closed }));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ fallbackLang: 'es' }),
        { provide: HlmDialogService, useValue: { open } },
      ],
    });
    const result = TestBed.inject(DialogService).open<string>(Probe, { name: 'Eva' }, 'lg');
    expect(open).toHaveBeenCalledWith(Probe, {
      context: { name: 'Eva' },
      contentClass: 'sm:max-w-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto',
      closeLabel: 'common.close',
    });
    closed.next('done');
    expect(await result).toBe('done');
  });

  it('does not open twice what is open already, and does once it has closed', async () => {
    const closed: Subject<string>[] = [];
    const open = vi.fn(() => ({ closed$: closed[closed.push(new Subject<string>()) - 1] }));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ fallbackLang: 'es' }),
        { provide: HlmDialogService, useValue: { open } },
      ],
    });
    const dialogs = TestBed.inject(DialogService);
    const first = dialogs.open(Probe, { title: 'Move' });
    expect(await dialogs.open(Probe, { title: 'Move' })).toBeUndefined();
    // Another question, over the first.
    void dialogs.open(Probe, { title: 'Sure?' });
    expect(open).toHaveBeenCalledTimes(2);
    closed[0].next('done');
    expect(await first).toBe('done');
    void dialogs.open(Probe, { title: 'Move' });
    expect(open).toHaveBeenCalledTimes(3);
  });

  it('uses the medium size by default', () => {
    const open = vi.fn((_c: unknown, _o: unknown) => ({ closed$: new Subject() }));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ fallbackLang: 'es' }),
        { provide: HlmDialogService, useValue: { open } },
      ],
    });
    void TestBed.inject(DialogService).open(Probe, {});
    expect(open.mock.calls[0][1]).toMatchObject({
      contentClass: expect.stringContaining('sm:max-w-lg'),
    });
  });

  it('leaves a sticky dialog to its own buttons', () => {
    const open = vi.fn((_c: unknown, _o: unknown) => ({ closed$: new Subject() }));
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ fallbackLang: 'es' }),
        { provide: HlmDialogService, useValue: { open } },
      ],
    });
    void TestBed.inject(DialogService).open(Probe, {}, 'md', true);
    expect(open.mock.calls[0][1]).toMatchObject({ disableClose: true, showCloseButton: false });
  });

  it('gives dialog components their data and their dialog', () => {
    const { providers, ref } = provideDialog({ name: 'Eva' });
    TestBed.configureTestingModule({ providers });
    const probe = TestBed.createComponent(Probe).componentInstance;
    expect(probe.data.name).toBe('Eva');
    expect(probe.ref).toBe(ref);
  });
});
