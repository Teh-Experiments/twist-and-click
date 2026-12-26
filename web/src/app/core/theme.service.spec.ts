import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ThemeService, readableOn } from './theme.service';

describe('ThemeService', () => {
  let listeners: (() => void)[];
  let media: { matches: boolean; addEventListener: (t: string, l: () => void) => void };

  function create(stored?: string): ThemeService {
    localStorage.clear();
    if (stored) localStorage.setItem('tc.theme', stored);
    listeners = [];
    media = { matches: false, addEventListener: (_t, l) => listeners.push(l) };
    vi.spyOn(window, 'matchMedia').mockReturnValue(media as unknown as MediaQueryList);
    TestBed.configureTestingModule({});
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }

  const root = () => TestBed.inject(DOCUMENT).documentElement;

  afterEach(() => {
    root().classList.remove('dark');
    root().style.cssText = '';
    root().removeAttribute('data-skin');
    root().removeAttribute('data-accent');
    // Other specs in the same run must not start in dark mode.
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('follows the device by default', () => {
    const service = create();
    expect(service.mode()).toBe('system');
    expect(service.dark()).toBe(false);
    media.matches = true;
    listeners.forEach((l) => l());
    expect(service.dark()).toBe(true);
    expect(root().classList.contains('dark')).toBe(true);
  });

  it('prints in light colours, and goes back to dark after', () => {
    create('dark');
    window.dispatchEvent(new Event('beforeprint'));
    expect(root().classList.contains('dark')).toBe(false);
    window.dispatchEvent(new Event('afterprint'));
    expect(root().classList.contains('dark')).toBe(true);
  });

  it("gives the phone's browser bar the colour of the stage", () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
    document.documentElement.style.setProperty('--stage', '#102030');
    const service = create();
    expect(meta.content).toBe('#102030');
    root().style.setProperty('--stage', '#405060');
    service.applySchool({});
    expect(meta.content).toBe('#405060');
    meta.remove();
  });

  it('keeps the choice made on this device', () => {
    const service = create('dark');
    expect(service.mode()).toBe('dark');
    expect(service.dark()).toBe(true);
    service.setMode('light');
    TestBed.tick();
    expect(localStorage.getItem('tc.theme')).toBe('light');
    expect(service.dark()).toBe(false);
    service.setMode('system');
    TestBed.tick();
    expect(localStorage.getItem('tc.theme')).toBeNull();
  });

  it('ignores unknown stored values', () => {
    expect(create('purple').mode()).toBe('system');
  });

  it('still switches when storage is refused', () => {
    const service = create();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    service.setMode('dark');
    TestBed.tick();
    expect(service.dark()).toBe(true);
  });

  it('starts from the device when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    TestBed.configureTestingModule({});
    expect(TestBed.inject(ThemeService).mode()).toBe('system');
  });

  it('wears the mode the school set for everyone, and remembers what the user picked', () => {
    const service = create('light');
    service.applySchool({ theme_lock: 'dark' });
    TestBed.tick();
    expect(service.mode()).toBe('dark');
    expect(service.dark()).toBe(true);
    expect(localStorage.getItem('tc.theme')).toBe('light');
    // Following the device can be the school's mode too.
    service.applySchool({ theme_lock: 'system' });
    media.matches = true;
    listeners.forEach((l) => l());
    expect(service.dark()).toBe(true);
    // Without one, each person is back to their own.
    service.applySchool({ theme_lock: null });
    TestBed.tick();
    expect(service.mode()).toBe('light');
    expect(service.dark()).toBe(false);
  });

  it("applies the school's accent colour, or goes back to the default", () => {
    const service = create();
    service.setAccent('#fde047');
    expect(root().style.getPropertyValue('--brand')).toBe('#fde047');
    expect(root().style.getPropertyValue('--brand-foreground')).toBe('#18181b');
    service.setAccent('not a colour');
    expect(root().style.getPropertyValue('--brand')).toBe('');
    service.setAccent('#123456');
    expect(root().hasAttribute('data-accent')).toBe(true);
    service.setAccent(null);
    expect(root().style.getPropertyValue('--brand')).toBe('');
    expect(root().hasAttribute('data-accent')).toBe(false);
  });

  it("puts on the school's skin, and the default for unknown ones", () => {
    const service = create();
    // Without its styles on the page a skin cannot be worn.
    expect(service.setSkin('bosque')).toBe('escenario');
    service.addSkin('bosque', ':root { --stage: green }');
    expect(service.setSkin('bosque')).toBe('bosque');
    expect(root().dataset['skin']).toBe('bosque');
    service.applySchool({
      skin: 'neon',
      skin_css: ':root { --stage: pink }',
      accent_color: '#123456',
    });
    expect(root().dataset['skin']).toBe('neon');
    expect(root().style.getPropertyValue('--brand')).toBe('#123456');
    service.applySchool(null);
    expect(root().dataset['skin']).toBe('escenario');
    expect(root().hasAttribute('data-accent')).toBe(false);
  });

  it("replaces a skin's styles instead of piling them up", () => {
    const service = create();
    const styles = () =>
      [...document.head.querySelectorAll('style')].filter((s) =>
        s.textContent?.includes('--again'),
      );
    service.addSkin('again', ':root { --again: 1 }');
    service.addSkin('again', ':root { --again: 2 }');
    expect(styles().map((s) => s.textContent)).toEqual([':root { --again: 2 }']);
  });
});

describe('readableOn', () => {
  it('picks white on dark colours and near-black on light ones', () => {
    expect(readableOn('#6d28d9')).toBe('#ffffff');
    expect(readableOn('#000000')).toBe('#ffffff');
    expect(readableOn('#ffffff')).toBe('#18181b');
    expect(readableOn('#fde047')).toBe('#18181b');
  });
});
