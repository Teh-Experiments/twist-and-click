import { Signal, WritableSignal, linkedSignal } from '@angular/core';
import { same } from '../../../shared/changes.utils';

/**
 * A form's model that follows the saved settings, except while it holds
 * changes not saved yet: another section saving its own part must not clear
 * what is being typed here.
 */
export function unsavedForm<S, M>(settings: Signal<S>, formOf: (s: S) => M): WritableSignal<M> {
  return linkedSignal<S, M>({
    source: settings,
    computation: (now, before) =>
      before && !same(before.value, formOf(before.source)) ? before.value : formOf(now),
  });
}
