import { WritableSignal, computed, inject, linkedSignal } from '@angular/core';
import { SessionService } from './session.service';

/**
 * A signal about whoever is logged in: it starts empty again when someone else
 * logs in on the same page, so nobody sees what was loaded for another person.
 */
export function ownSignal<T>(empty: T): WritableSignal<T> {
  const session = inject(SessionService);
  // Computed, so changes to the same person (a new name) keep what is loaded.
  const person = computed(() => session.user()?.id);
  return linkedSignal({ source: person, computation: () => empty });
}

/**
 * For asking the API about whoever is logged in: called before asking, it
 * gives a check for when the answer comes. If someone else logged in
 * meanwhile, the answer is about the person before and must be dropped.
 */
export function ownAnswers(): () => () => boolean {
  const session = inject(SessionService);
  return () => {
    const asking = session.user()?.id;
    return () => session.user()?.id === asking;
  };
}
