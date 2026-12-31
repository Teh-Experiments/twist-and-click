import { Signal, WritableSignal, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { errorMessage } from '../core/notify.service';

/** What a dialog closes with once its delete button has deleted what it shows. */
export const REMOVED = 'removed';

interface DialogAction {
  /** On its way: the dialog waits (`holdDialogWhile`). */
  readonly busy: Signal<boolean>;
  /** Runs it over the dialog, and then `close` once it answers true. */
  run(action: () => Promise<boolean>, close: () => void): Promise<void>;
}

/**
 * Runs what a button other than Save does in a dialog with a form: deleting,
 * above all. It asks and works over the dialog, so a "no", or a failure (said
 * in `error`), goes back to what was typed.
 */
export function dialogAction(error: WritableSignal<string>): DialogAction {
  const translate = inject(TranslateService);
  const busy = signal(false);
  return {
    busy: busy.asReadonly(),
    async run(action, close) {
      if (busy()) return;
      busy.set(true);
      error.set('');
      try {
        if (await action()) close();
      } catch (err) {
        error.set(errorMessage(err, translate));
      } finally {
        busy.set(false);
      }
    },
  };
}
