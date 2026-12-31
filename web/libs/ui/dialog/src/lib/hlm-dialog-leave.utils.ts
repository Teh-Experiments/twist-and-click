import type { BrnDialogRef } from '@spartan-ng/brain/dialog';

/**
 * Asks before Escape, the close button or a tap outside close the dialog: it
 * stays open unless the answer is yes. The dialog's own buttons still close it
 * at once.
 */
export function askBeforeDismiss(ref: BrnDialogRef, mayClose: () => Promise<boolean>): void {
  let asking = false;
  ref.dismiss = () => {
    // Held while it saves, or a dialog only its own buttons close.
    if (!ref.open || ref['initialOptions'].disableClose) return false;
    if (!asking) {
      asking = true;
      void mayClose()
        .then((yes) => yes && ref.close())
        .finally(() => (asking = false));
    }
    return false;
  };
}
