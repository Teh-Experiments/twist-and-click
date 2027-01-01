import { Injector, Resource, ResourceSnapshot, Signal, effect, linkedSignal } from '@angular/core';

/** The part of an Angular resource that loading again needs. */
interface Reloadable {
  readonly isLoading: Signal<boolean>;
  reload(): boolean;
}

/** Resolves once the resource is not loading. */
function settled(resource: Reloadable, injector: Injector): Promise<void> {
  return new Promise((resolve) => {
    const watch = effect(
      () => {
        if (resource.isLoading()) return;
        watch.destroy();
        resolve();
      },
      { injector },
    );
  });
}

/**
 * Loads a resource again after a change, and waits for the answer, so the
 * buttons stay busy until the list is the new one. Angular's own `reload()`
 * does nothing while a load is under way, and that load may have been answered
 * before the change: it is left to finish first, and then asked again.
 */
export async function reloadFresh(resource: Reloadable, injector: Injector): Promise<void> {
  await settled(resource, injector);
  resource.reload();
  await settled(resource, injector);
}

/**
 * What a resource last loaded, for the page to show. Angular's own `value` is
 * empty after a reload that failed, and while another thing loads; here:
 * - a reload that fails leaves on screen what was there (a phone just woken
 *   may have no connection yet);
 * - with `whileLoading`, so does loading something else (another term or week).
 * Null before the first answer, and when the first try failed.
 */
export function lastValue<T>(
  resource: Resource<T | undefined>,
  options: { whileLoading?: boolean } = {},
): Signal<T | null> {
  return linkedSignal<ResourceSnapshot<T | undefined>, T | null>({
    source: resource.snapshot,
    computation: (now, before) => {
      const was = before?.value ?? null;
      if (now.status === 'error') return before?.source.status === 'reloading' ? was : null;
      if (now.status === 'reloading') return now.value ?? was;
      if (now.status === 'loading') return now.value ?? (options.whileLoading ? was : null);
      return now.value ?? null;
    },
  });
}
