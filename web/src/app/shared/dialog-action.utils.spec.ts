import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { later, provideTestApp } from '../../testing/providers';
import { dialogAction } from './dialog-action.utils';

describe('dialogAction', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const error = signal('from before');
    return {
      error,
      close: vi.fn(),
      ...TestBed.runInInjectionContext(() => ({ action: dialogAction(error) })),
    };
  }

  it('closes the dialog once it is done, not on a no', async () => {
    const { action, close, error } = setup();
    await action.run(async () => false, close);
    expect(close).not.toHaveBeenCalled();
    expect(error()).toBe('');
    await action.run(async () => true, close);
    expect(close).toHaveBeenCalledOnce();
  });

  it('says what went wrong and leaves the dialog open', async () => {
    const { action, close, error } = setup();
    await action.run(() => Promise.reject(new Error('x')), close);
    expect(error()).toBe('errors.unknown');
    expect([close.mock.calls.length, action.busy()]).toEqual([0, false]);
  });

  it('does one thing at a time', async () => {
    const { action, close } = setup();
    const answer = later<boolean>();
    const first = action.run(() => answer.promise, close);
    expect(action.busy()).toBe(true);
    const second = vi.fn().mockResolvedValue(true);
    await action.run(second, close);
    expect(second).not.toHaveBeenCalled();
    answer.resolve(true);
    await first;
    expect(close).toHaveBeenCalledOnce();
  });
});
