import { Signal, inject, signal } from '@angular/core';
import { NotifyService } from '../core/notify.service';
import { keepFocus } from './keep-focus.utils';

/** Runs what the buttons of a page do. */
export interface ActionRunner {
  /** One is on its way: the buttons wait. */
  readonly busy: Signal<boolean>;
  /**
   * Runs it, then says `done` (a translation key, or how to pick one from the
   * answer, undefined to say nothing), or why it failed. Resolves with whether
   * it worked. An action that answers `false` was called off ("Cancel" on what
   * it asked): it worked, but nothing changed, so nothing is said or loaded.
   * One at a time: the second click of a double click comes before the buttons
   * are drawn as waiting, and does nothing.
   */
  run<T>(
    action: () => Promise<T>,
    done?: string | ((answer: T) => string | undefined),
  ): Promise<boolean>;
}

/**
 * One way to run what a button does: the buttons wait, a message says how it
 * went, and `after` (usually loading the page again) follows either way, since
 * what failed may have changed something too.
 */
export function actionRunner(after?: () => unknown): ActionRunner {
  const notify = inject(NotifyService);
  const busy = signal(false);
  return {
    busy: busy.asReadonly(),
    async run(action, done) {
      if (busy()) return false;
      busy.set(true);
      // Until the buttons are back: one that waits can't have the focus.
      return keepFocus(async () => {
        let worked = false;
        let calledOff = false;
        try {
          const answer = await action();
          worked = true;
          calledOff = answer === false;
          const message = typeof done === 'function' ? done(answer) : done;
          if (message && !calledOff) notify.success(message);
        } catch (err) {
          notify.error(err);
        }
        try {
          if (!calledOff) await after?.();
        } finally {
          busy.set(false);
        }
        return worked;
      });
    },
  };
}
