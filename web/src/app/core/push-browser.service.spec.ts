import { PushBrowserService } from './push-browser.service';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';

describe('PushBrowserService', () => {
  const browser = new PushBrowserService();
  let subscription: { unsubscribe: ReturnType<typeof vi.fn> } | null;
  const made = (endpoint: string) => ({
    toJSON: () => ({ endpoint, keys: { p256dh: 'pub', auth: 'secret' } }),
    options: { applicationServerKey: new Uint8Array([251, 255, 190, 1]).buffer },
    unsubscribe: vi.fn(async () => (subscription = null)),
  });
  const pushManager = {
    getSubscription: vi.fn(async () => subscription),
    subscribe: vi.fn(async () => (subscription = made('https://push/new'))),
  };
  const worker = { pushManager, scope: new URL('.', document.baseURI).href };
  const listeners: ((e: { data: unknown }) => void)[] = [];
  const serviceWorker = {
    register: vi.fn().mockResolvedValue(worker),
    getRegistration: vi.fn().mockResolvedValue(worker),
    ready: Promise.resolve(worker),
    addEventListener: (_: string, listen: (e: { data: unknown }) => void) => listeners.push(listen),
  };

  /** A browser that can show them. */
  function able(permission = 'granted') {
    vi.stubGlobal('navigator', { userAgent: 'Chrome', maxTouchPoints: 0, serviceWorker });
    vi.stubGlobal('PushManager', class {});
    vi.stubGlobal('Notification', {
      permission,
      requestPermission: vi.fn().mockResolvedValue('denied'),
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    subscription = null;
    listeners.length = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('knows what each browser can do', () => {
    const on = (navigator: object, standalone = false) => {
      vi.stubGlobal('navigator', navigator);
      vi.stubGlobal('matchMedia', () => ({ matches: standalone }));
      return browser.support();
    };
    // An iPhone only shows them from the home screen, whatever the browser.
    expect(on({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe('install');
    // An iPad says it is a Mac.
    expect(on({ userAgent: MAC, maxTouchPoints: 5 })).toBe('install');
    expect(on({ userAgent: MAC, maxTouchPoints: 0 })).toBe('none');
    // Already there, on an iPhone too old for them.
    expect(on({ userAgent: IPHONE, maxTouchPoints: 5, standalone: true })).toBe('none');
    expect(on({ userAgent: IPHONE, maxTouchPoints: 5 }, true)).toBe('none');
    expect(browser.permission()).toBe('default');
    browser.listen({ open: () => undefined, told: () => undefined });

    able();
    expect(browser.support()).toBe('ready');
    expect(browser.permission()).toBe('granted');
  });

  it('asks the person', async () => {
    able();
    expect(await browser.ask()).toBe('denied');
  });

  it('makes a new address with the school’s key, in place of an old one', async () => {
    able();
    const old = made('https://push/old');
    subscription = old;
    expect(await browser.subscribe('BKey')).toEqual({
      endpoint: 'https://push/new',
      public_key: 'pub',
      auth_token: 'secret',
    });
    expect(old.unsubscribe).toHaveBeenCalled();
    expect(serviceWorker.register).toHaveBeenCalledWith(new URL('sw.js', document.baseURI));
    expect(pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: 'BKey',
    });
  });

  it('gives the address it has, with its key as the school writes it, and lets it go', async () => {
    able();
    expect(await browser.current()).toBeNull();
    subscription = made('https://push/now');
    const now = await browser.current();
    expect([now?.address.endpoint, now?.key]).toEqual(['https://push/now', '-_--AQ']);
    await browser.unsubscribe();
    expect(await browser.current()).toBeNull();
    // Nothing was ever started in this browser.
    serviceWorker.getRegistration.mockResolvedValue(undefined);
    await browser.unsubscribe();
    expect(await browser.current()).toBeNull();
    serviceWorker.getRegistration.mockResolvedValue(worker);
  });

  it('leaves alone the address of a school at the root of the same website', async () => {
    able();
    subscription = made('https://push/root-school');
    // This school, in a folder, has no worker yet: the browser answers with the one above it.
    const above = new URL('/', document.baseURI).href + 'not-this-folder/';
    serviceWorker.getRegistration.mockResolvedValue({ pushManager, scope: above });
    expect(await browser.current()).toBeNull();
    await browser.unsubscribe();
    expect(subscription).not.toBeNull();
    serviceWorker.getRegistration.mockResolvedValue(worker);
  });

  it('hears of notifications that arrive or are tapped while the app is open', () => {
    able();
    const open = vi.fn();
    const told = vi.fn();
    browser.listen({ open, told });
    listeners[0]({ data: { open: '/student/spots' } });
    listeners[0]({ data: { told: true } });
    listeners[0]({ data: { other: 1 } });
    expect(open.mock.calls).toEqual([['/student/spots']]);
    expect(told).toHaveBeenCalledTimes(1);
  });
});
