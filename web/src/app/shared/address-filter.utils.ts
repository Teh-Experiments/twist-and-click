import { WritableSignal, effect, inject, linkedSignal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AddressService } from '../core/address.service';

/** How a filter's value reads in an address. */
export interface AsText<T> {
  /** From what the address says, null for nothing: anyone can have written it. */
  read: (text: string | null) => T;
  /** Null for the value a page starts with. */
  write: (value: T) => string | number | null;
}

/** On or off: `?name=1`. */
export const SWITCH: AsText<boolean> = {
  read: (text) => text === '1',
  write: (on) => (on ? 1 : null),
};

/** One of a list, or `usual` for none of them. */
export function oneOf<T extends string, U extends T | null>(
  all: readonly T[],
  usual: U,
): AsText<T | U> {
  return {
    read: (text) => all.find((one) => one === text) ?? usual,
    write: (value) => (value === usual ? null : value),
  };
}

/** The id of something, or null. */
export const ID: AsText<number | null> = {
  read: (text) => Number(text) || null,
  write: (id) => id,
};

/**
 * A page's filter, kept in its address as `?name=`: coming back from another
 * page finds it as it was left. It is a signal like any other. Call it in the
 * component's field initialisers.
 */
export function addressFilter<T>(name: string, { read, write }: AsText<T>): WritableSignal<T> {
  const address = inject(AddressService);
  const route = inject(ActivatedRoute);
  const params = toSignal(route.queryParamMap, { initialValue: route.snapshot.queryParamMap });
  const asked = () => params().get(name);
  const value = linkedSignal(() => read(asked()));
  effect(() => {
    const kept = write(value());
    untracked(() => {
      if (kept !== write(read(asked()))) address.write({ [name]: kept });
    });
  });
  return value;
}
