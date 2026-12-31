import { DestroyRef, inject } from '@angular/core';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { askBeforeDismiss } from '@spartan-ng/helm/dialog';
import { UnsavedService } from './unsaved.service';

/**
 * Asks before what `changed` says is not saved yet is lost, in a page or a
 * dialog. Call it in the component's constructor or field initialisers. A
 * form needs no call of its own: FormCareDirective makes it.
 */
export function askBeforeLosing(changed: () => boolean): void {
  const unsaved = inject(UnsavedService);
  const dialog = inject(BrnDialogRef, { optional: true });
  inject(DestroyRef).onDestroy(unsaved.watch(changed, dialog));
  if (dialog) askBeforeDismiss(dialog, () => unsaved.mayLeave(dialog));
}
