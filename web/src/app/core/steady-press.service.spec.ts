import { TestBed } from '@angular/core/testing';
import { SteadyPressService } from './steady-press.service';

describe('SteadyPressService', () => {
  let list: HTMLElement;
  const pressed: string[] = [];
  let start = Date.now();

  /** Rows that leave when they are pressed, as in a list of people to answer. */
  function row(name: string): HTMLButtonElement {
    const button = list.appendChild(document.createElement('button'));
    button.addEventListener('click', () => {
      pressed.push(name);
      button.remove();
    });
    return button;
  }

  function press(on: Element, x = 10, y = 10, detail = 1): void {
    const at = { bubbles: true, cancelable: true, clientX: x, clientY: y };
    if (detail) on.dispatchEvent(new MouseEvent('pointerdown', at));
    on.dispatchEvent(new MouseEvent('click', { ...at, detail }));
  }

  beforeAll(() => TestBed.inject(SteadyPressService).start());
  beforeEach(() => {
    // Each test starts long after the one before.
    vi.useFakeTimers({ now: (start += 60_000) });
    list = document.body.appendChild(document.createElement('div'));
    pressed.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
    list.remove();
  });

  it('keeps a double click off the row that took the place of the first', () => {
    const [ana, eva] = [row('Ana'), row('Eva')];
    press(ana);
    vi.advanceTimersByTime(150);
    press(eva);
    expect(pressed).toEqual(['Ana']);
  });

  it('keeps on for as long as they go on pressing, and lets a later press through', () => {
    const [ana, eva] = [row('Ana'), row('Eva')];
    press(ana);
    for (let i = 0; i < 6; i++) {
      vi.advanceTimersByTime(200);
      press(eva);
    }
    expect(pressed).toEqual(['Ana']);
    vi.advanceTimersByTime(500);
    press(eva);
    expect(pressed).toEqual(['Ana', 'Eva']);
  });

  it('lets quick presses through on the same button, or somewhere else', () => {
    const next = list.appendChild(document.createElement('button'));
    const steps = vi.fn();
    next.addEventListener('click', steps);
    press(next);
    press(next);
    expect(steps).toHaveBeenCalledTimes(2);
    press(row('Eva'), 10, 60);
    expect(pressed).toEqual(['Eva']);
  });

  it('keeps a double click from closing the dialog its first click opened', () => {
    const open = list.appendChild(document.createElement('button'));
    const cover = list.appendChild(document.createElement('div'));
    const close = vi.fn();
    cover.addEventListener('click', close);
    press(open);
    press(cover);
    expect(close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    press(cover);
    expect(close).toHaveBeenCalled();
  });

  it('leaves the keyboard alone', () => {
    const [ana, eva] = [row('Ana'), row('Eva')];
    press(ana);
    press(eva);
    press(eva, 0, 0, 0);
    expect(pressed).toEqual(['Ana', 'Eva']);
  });
});
