import { ComponentType } from '@angular/cdk/portal';
import { Injectable, Signal, effect, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmDialogService, dialogHeld, holdDialog } from '@spartan-ng/helm/dialog';
import { firstValueFrom } from 'rxjs';

export type DialogSize = 'sm' | 'md' | 'lg';

const SIZES: Record<DialogSize, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
};

/** What tells one dialog from another: a question is the same one when it asks the same. */
interface Shown {
  component: ComponentType<unknown>;
  title: unknown;
}

/** Opens components as modal dialogs and waits for their result. */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly hlm = inject(HlmDialogService);
  private readonly translate = inject(TranslateService);
  /** Those open now. */
  private readonly shown = new Set<Shown>();

  /**
   * Resolves with what the dialog closed with, or undefined when it was dismissed.
   * A `sticky` one only closes with its own buttons, for work a stray tap must not stop.
   * One already open is not opened again: a second press came while it loaded what it shows.
   */
  async open<R = unknown, D extends object = object>(
    component: ComponentType<unknown>,
    data: D,
    size: DialogSize = 'md',
    sticky = false,
  ): Promise<R | undefined> {
    const title = (data as { title?: unknown }).title;
    if ([...this.shown].some((s) => s.component === component && s.title === title)) return;
    const ref = this.hlm.open<R, D>(component, {
      context: data,
      contentClass: `${SIZES[size]} max-h-[calc(100dvh-2rem)] overflow-y-auto`,
      closeLabel: this.translate.instant('common.close'),
      ...(sticky ? { disableClose: true, showCloseButton: false } : {}),
    });
    const one: Shown = { component, title };
    this.shown.add(one);
    return firstValueFrom(ref.closed$).finally(() => this.shown.delete(one));
  }
}

/** The data a dialog was opened with. Call in the dialog component's field initialisers. */
export function injectDialogData<D>(): D {
  return injectBrnDialogContext<D>();
}

/** The open dialog, to close it with a result. */
export function injectDialogRef<R = unknown>(): BrnDialogRef<R> {
  return inject(BrnDialogRef) as BrnDialogRef<R>;
}

/**
 * Keeps the dialog open while `busy`: what is being saved can't be stopped, so
 * closing would look like it had been. Escape, the X and a tap outside do
 * nothing, and Cancel is disabled with the signal it returns. Call in the
 * dialog component's field initialisers.
 */
export function holdDialogWhile(busy: () => boolean): Signal<boolean> {
  const ref = injectDialogRef<never>();
  effect(() => holdDialog(ref, busy()));
  return dialogHeld(ref);
}
