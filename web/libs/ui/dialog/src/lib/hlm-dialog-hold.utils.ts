import { type Signal, type WritableSignal, signal } from '@angular/core';
import type { BrnDialogRef } from '@spartan-ng/brain/dialog';

const states = new WeakMap<object, { held: WritableSignal<boolean>; always: boolean }>();

function stateOf(ref: BrnDialogRef<never>) {
  let state = states.get(ref);
  if (!state) {
    state = { held: signal(false), always: !!ref['initialOptions']?.disableClose };
    states.set(ref, state);
  }
  return state;
}

/** Whether the dialog has to stay open for now. */
export function dialogHeld(ref: BrnDialogRef<never>): Signal<boolean> {
  return stateOf(ref).held.asReadonly();
}

/**
 * Keeps the dialog open: Escape, the close button and a tap outside do nothing
 * until it is let go. The library only takes `disableClose` when a dialog
 * opens, but looks at it each time one is dismissed.
 */
export function holdDialog(ref: BrnDialogRef<never>, on: boolean): void {
  const { held, always } = stateOf(ref);
  held.set(on);
  ref['initialOptions'].disableClose = always || on;
}
