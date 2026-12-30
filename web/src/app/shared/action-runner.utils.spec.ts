import { TestBed } from '@angular/core/testing';
import { mockNotify } from '../../testing/providers';
import { actionRunner } from './action-runner.utils';

describe('actionRunner', () => {
  function setup(after?: () => unknown) {
    const notify = mockNotify();
    TestBed.configureTestingModule({ providers: [notify.provider] });
    return {
      action: TestBed.runInInjectionContext(() => actionRunner(after)),
      notify: notify.mock,
    };
  }

  it('makes the buttons wait until the page has loaded again', async () => {
    let loaded!: () => void;
    const after = vi.fn(() => new Promise<void>((resolve) => (loaded = resolve)));
    const { action, notify } = setup(after);
    const running = action.run(async () => 1, 'common.saved');
    expect(action.busy()).toBe(true);
    expect(after).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(after).toHaveBeenCalled());
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(action.busy()).toBe(true);
    loaded();
    expect(await running).toBe(true);
    expect(action.busy()).toBe(false);
  });

  it('gives the keyboard back its button once the page has loaded again, however long it takes', async () => {
    const button = document.body.appendChild(document.createElement('button'));
    const { action } = setup(async () => {
      button.disabled = true;
      button.blur();
      // Longer than keepFocus goes on trying.
      await new Promise((done) => setTimeout(done, 700));
      button.disabled = false;
    });
    button.focus();
    await action.run(async () => 1);
    await vi.waitFor(() => expect(document.activeElement).toBe(button));
    button.remove();
  });

  it('says why it failed, and still loads the page again', async () => {
    const after = vi.fn();
    const { action, notify } = setup(after);
    const down = new Error('down');
    expect(await action.run(() => Promise.reject(down), 'common.saved')).toBe(false);
    expect(notify.error).toHaveBeenCalledWith(down);
    expect(notify.success).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
    expect(action.busy()).toBe(false);
  });

  it('says and loads nothing when the action was called off', async () => {
    const after = vi.fn();
    const { action, notify } = setup(after);
    expect(await action.run(async () => false, 'common.saved')).toBe(true);
    expect(notify.success).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
    expect(action.busy()).toBe(false);
  });

  it('says nothing when there is nothing to say', async () => {
    const { action, notify } = setup();
    expect(await action.run(async () => undefined)).toBe(true);
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('runs once for the two clicks of a double click', async () => {
    const { action } = setup();
    const save = vi.fn().mockResolvedValue(1);
    const [first, second] = await Promise.all([action.run(save), action.run(save)]);
    expect([first, second]).toEqual([true, false]);
    expect(save).toHaveBeenCalledTimes(1);
    expect(await action.run(save)).toBe(true);
  });
});
