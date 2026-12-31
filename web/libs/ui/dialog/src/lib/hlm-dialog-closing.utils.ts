import type { BrnDialogRef } from '@spartan-ng/brain/dialog';

/**
 * A dialog that has closed is still drawn for a moment, while it fades out,
 * and its form can be sent once more: with a second Enter, or a click on
 * "Save". From then on it takes neither.
 */
export function ignoreOnceClosing(ref: BrnDialogRef, dialog: HTMLElement): void {
  ref.closing$.subscribe(() => {
    for (const type of ['click', 'submit']) {
      dialog.addEventListener(type, stop, { capture: true });
    }
  });
}

function stop(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}
