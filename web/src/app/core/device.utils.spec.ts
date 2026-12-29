import { isAndroid, isAppleTouch, isOnHomeScreen, isTouch } from './device.utils';

describe('device utils', () => {
  const on = (navigator: object, shown: string[] = []) => {
    vi.stubGlobal('navigator', { userAgent: '', maxTouchPoints: 0, ...navigator });
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: shown.some((each) => query.includes(each)),
    }));
  };
  afterEach(() => vi.unstubAllGlobals());

  it('tells an iPhone and an iPad from a Mac and an Android', () => {
    on({ userAgent: 'iPhone' });
    expect([isAppleTouch(), isAndroid()]).toEqual([true, false]);
    on({ userAgent: 'Macintosh', maxTouchPoints: 5 });
    expect(isAppleTouch()).toBe(true);
    on({ userAgent: 'Macintosh' });
    expect(isAppleTouch()).toBe(false);
    on({ userAgent: 'Linux; Android 16; Pixel 9' });
    expect([isAppleTouch(), isAndroid()]).toEqual([false, true]);
  });

  it('knows a finger from a mouse', () => {
    on({}, ['coarse']);
    expect(isTouch()).toBe(true);
    on({});
    expect(isTouch()).toBe(false);
    vi.stubGlobal('matchMedia', undefined);
    expect(isTouch()).toBe(false);
  });

  it('knows when it was opened from the home screen', () => {
    on({});
    expect(isOnHomeScreen()).toBe(false);
    on({ standalone: true });
    expect(isOnHomeScreen()).toBe(true);
    // An iPhone shows it as "standalone", Android as "minimal-ui".
    for (const mode of ['standalone', 'minimal-ui']) {
      on({}, [`(display-mode: ${mode})`]);
      expect(isOnHomeScreen()).toBe(true);
    }
  });
});
