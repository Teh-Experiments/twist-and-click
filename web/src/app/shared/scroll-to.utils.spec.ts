import { scrollToWhileLoading, whenPageCanScroll } from './scroll-to.utils';

describe('scrollToWhileLoading', () => {
  let resize: () => void;
  const observe = vi.fn();
  const disconnect = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    observe.mockClear();
    disconnect.mockClear();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(changed: () => void) {
          resize = changed;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function target() {
    const el = document.createElement('div');
    const scroll = vi.fn();
    el.scrollIntoView = scroll;
    scrollToWhileLoading(el);
    return scroll;
  }

  it('comes back to the element when the page grows, for a few seconds', () => {
    const scroll = target();
    expect(scroll).toHaveBeenCalledTimes(1);
    resize();
    expect(scroll).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(3000);
    expect(disconnect).toHaveBeenCalled();
  });

  it('stops as soon as the person scrolls', () => {
    target();
    dispatchEvent(new Event('wheel'));
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('follows the column it is in, which can grow while the page stays as tall', () => {
    const column = document.createElement('div');
    const card = document.createElement('div');
    card.scrollIntoView = vi.fn();
    document.body.append(column);
    column.append(card);
    scrollToWhileLoading(card);
    const watched = observe.mock.calls.map(([box]) => box);
    expect(watched).toEqual(expect.arrayContaining([card, column, document.body]));
    column.remove();
  });
});

describe('whenPageCanScroll', () => {
  const page = document.documentElement;
  afterEach(() => (page.className = ''));

  it('scrolls at once when nothing is open', () => {
    const scroll = vi.fn();
    whenPageCanScroll(scroll)();
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('waits for an open sheet to close, unless told to give up', async () => {
    const [scroll, dropped] = [vi.fn(), vi.fn()];
    page.classList.add('cdk-global-scrollblock');
    whenPageCanScroll(scroll);
    whenPageCanScroll(dropped)();
    page.classList.add('other');
    await Promise.resolve();
    expect(scroll).not.toHaveBeenCalled();
    page.classList.remove('cdk-global-scrollblock');
    await Promise.resolve();
    page.classList.remove('other');
    await Promise.resolve();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(dropped).not.toHaveBeenCalled();
  });
});
