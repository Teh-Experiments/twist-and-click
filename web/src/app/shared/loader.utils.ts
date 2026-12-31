import {
  DestroyRef,
  Signal,
  WritableSignal,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { NotifyService } from '../core/notify.service';
import { SchoolClockService } from '../core/school-clock.service';
import { isGone } from './is-gone.utils';

/** What a page loads, and how it is going. */
export interface Loader<T> {
  /** The last answer; undefined until there is one. Pages can correct it after a change of theirs. */
  readonly value: WritableSignal<T | undefined>;
  readonly loading: Signal<boolean>;
  /** Nothing to show, because it could not be loaded: offer to try again. */
  readonly failed: Signal<boolean>;
  /** Why, when `failed`. */
  readonly error: Signal<unknown>;
  /** Loads the same again, leaving what is on screen until the answer comes. */
  reload(): Promise<void>;
}

interface LoaderOptions {
  keep?: boolean;
  whenBack?: boolean;
  again?: () => unknown;
}

/**
 * Loads something for a page: `loader(load)` once, `loader(params, load)`
 * again whenever what it depends on (`params`) changes. Only the answer to the
 * last request counts: one that comes late, after moving on to another week or
 * term, or leaving the page, is dropped.
 *
 * What was on screen goes when `params` changes, since it is about something
 * else; with `keep` it stays until the new answer comes. `params` should give a
 * plain value (an id, a date), since any new object loads again.
 *
 * What the server no longer has (deleted, or not theirs to see any more) goes
 * from the screen too when it is asked for again.
 *
 * With `whenBack` it also loads again when they come back to the app or open a
 * notification: for the pages notifications open, never for one with a form
 * that would lose what was typed. With `again`, when that value changes: for a
 * list that its page tells about changes made elsewhere.
 */
export function loader<P, T>(
  params: () => P,
  load: (params: P) => Promise<T>,
  options?: LoaderOptions,
): Loader<T>;
export function loader<T>(load: () => Promise<T>, options?: LoaderOptions): Loader<T>;
export function loader<P, T>(
  first: (() => P) | (() => Promise<T>),
  second?: ((params: P) => Promise<T>) | LoaderOptions,
  third?: LoaderOptions,
): Loader<T> {
  // Without params, what is given first is the loading itself.
  const alone = typeof second !== 'function';
  const params = alone ? () => null as P : (first as () => P);
  const load = alone ? (first as () => Promise<T>) : second;
  const options = (alone ? second : third) ?? {};
  const notify = inject(NotifyService);
  const wanted = computed(params);
  const value = signal<T | undefined>(undefined);
  const loading = signal(true);
  const error = signal<unknown>(null);
  let last = 0;
  /** What the answer on screen was asked for: with `keep`, perhaps not what is wanted by now. */
  let about: P | undefined;

  async function run(again: boolean, quietly = false): Promise<void> {
    const turn = ++last;
    loading.set(true);
    error.set(null);
    if (!again && !options.keep) value.set(undefined);
    const now = wanted();
    try {
      const answer = await load(now);
      if (turn !== last) return;
      about = now;
      value.set(answer);
    } catch (err) {
      if (turn !== last) return;
      // What is on screen is still about the right thing, only not the latest.
      if (again && value() !== undefined && about === now && !isGone(err)) {
        if (!quietly) notify.error(err);
      } else {
        value.set(undefined);
        error.set(err);
      }
    } finally {
      if (turn === last) loading.set(false);
    }
  }

  effect(() => {
    wanted();
    untracked(() => void run(false));
  });
  /** Loads the same again when `signal` changes, not for the value it starts with. */
  const againWhen = (signal: () => unknown, load: () => unknown) => {
    let seen: unknown;
    let started = false;
    effect(() => {
      const now = signal();
      if (started && now !== seen) untracked(load);
      seen = now;
      started = true;
    });
  };
  if (options.again) againWhen(options.again, () => run(true));
  if (options.whenBack) {
    // A phone just woken may have no connection yet: what is on screen stays, and nothing is said.
    againWhen(inject(SchoolClockService).visits, () => loading() || run(true, true));
  }
  inject(DestroyRef).onDestroy(() => last++);

  return {
    value,
    loading: loading.asReadonly(),
    failed: computed(() => error() !== null),
    error: error.asReadonly(),
    reload: () => untracked(() => run(true)),
  };
}
