import { afterEach, expect, it, vi } from 'vitest';
import { noteAccount, onAccountNoted, someoneElse } from './signed-in.utils';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it('tells when another account has logged in since', () => {
  expect(someoneElse(1)).toBe(false);
  noteAccount(1);
  expect(someoneElse(1)).toBe(false);
  noteAccount(2);
  expect(someoneElse(1)).toBe(true);
  expect(someoneElse(undefined)).toBe(false);
});

it('hears of it from the other tabs, and of nothing else they keep', () => {
  const heard = vi.fn();
  onAccountNoted(heard);
  dispatchEvent(new StorageEvent('storage', { key: 'theme' }));
  expect(heard).not.toHaveBeenCalled();
  noteAccount(2);
  dispatchEvent(new StorageEvent('storage', { key: localStorage.key(0) }));
  expect(heard).toHaveBeenCalledOnce();
});

it('goes on without storage', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('off');
  });
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('off');
  });
  noteAccount(1);
  expect(someoneElse(2)).toBe(false);
});
