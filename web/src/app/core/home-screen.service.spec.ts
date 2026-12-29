import { TestBed } from '@angular/core/testing';
import { HomeScreenService } from './home-screen.service';

describe('HomeScreenService', () => {
  const ANDROID = { userAgent: 'Linux; Android 16; Pixel 9', maxTouchPoints: 5 };
  const listeners = new Map<string, (event: unknown) => void>();

  function open(navigator: object, shown = ['coarse']) {
    TestBed.resetTestingModule();
    vi.stubGlobal('navigator', navigator);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: shown.some((each) => query.includes(each)),
    }));
    vi.stubGlobal('addEventListener', (name: string, listen: (event: unknown) => void) =>
      listeners.set(name, listen),
    );
    const service = TestBed.inject(HomeScreenService);
    service.start();
    return service;
  }

  /** The browser says that the app can be installed. */
  function offer(outcome: 'accepted' | 'dismissed' = 'accepted') {
    const event = {
      preventDefault: vi.fn(),
      prompt: vi.fn(async () => undefined),
      userChoice: Promise.resolve({ outcome }),
    };
    listeners.get('beforeinstallprompt')!(event);
    return event;
  }

  afterEach(() => {
    listeners.clear();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('knows the way on each device', () => {
    expect(open(ANDROID).way()).toBe('menu');
    expect(open({ userAgent: 'iPhone', maxTouchPoints: 5 }).way()).toBe('apple');
    expect(open({ userAgent: 'Windows', maxTouchPoints: 0 }, []).way()).toBeNull();
    // Opened from the home screen.
    expect(open(ANDROID, ['coarse', 'minimal-ui']).way()).toBeNull();
  });

  it('asks with the browser’s own question, once', async () => {
    const service = open(ANDROID);
    const event = offer('dismissed');
    expect(event.preventDefault).toHaveBeenCalled();
    expect(service.way()).toBe('ask');
    expect(await service.ask()).toBe(false);
    expect(event.prompt).toHaveBeenCalledTimes(1);
    // They can still do it from the browser's menu.
    expect(service.way()).toBe('menu');
    expect(await service.ask()).toBe(false);
    expect(event.prompt).toHaveBeenCalledTimes(1);
  });

  it('offers nothing once it is installed, until they take it off', async () => {
    const service = open(ANDROID);
    offer();
    expect(await service.ask()).toBe(true);
    expect(service.way()).toBeNull();
    expect(open(ANDROID).way()).toBeNull();
    // The browser only offers it again without the app.
    const later = open(ANDROID);
    offer();
    expect(later.way()).toBe('ask');
    // Installed from the browser's menu.
    listeners.get('appinstalled')!({});
    expect(later.way()).toBeNull();
    expect(open(ANDROID).way()).toBeNull();
  });

  it('leaves a computer to its browser', () => {
    const service = open({ userAgent: 'Windows', maxTouchPoints: 0 }, []);
    expect(offer().preventDefault).not.toHaveBeenCalled();
    expect(service.way()).toBeNull();
  });
});
