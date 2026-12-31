import { TestBed } from '@angular/core/testing';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { SkinsApiService } from '../../../../core/skins-api.service';
import { ThemeService } from '../../../../core/theme.service';
import { school, schoolSettings } from '../../../../../testing/fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  later,
} from '../../../../../testing/providers';
import { skinList } from '../../../../../testing/skins.fixtures';
import { stubImages } from '../../../../../testing/images';
import { SkinsService } from './skin-picker/skins.service';
import { AppearanceTabComponent } from './appearance-tab.component';

type Tab = AppearanceTabComponent & {
  setAccent(hex: string | null): void;
  setSkin(id: string): void;
  skinChanged(id: string): Promise<void>;
  look(): { skin: string; logo: string | null };
  reset(): void;
  removeLogo(): void;
  pickLogo(e: Event): Promise<void>;
  dirty(): boolean;
};

describe('AppearanceTabComponent', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function render(settings: SchoolSettings = schoolSettings()) {
    const api = mockService(SettingsApiService, {
      save: vi.fn(async (s: Partial<SchoolSettings>) => ({
        ...settings,
        ...s,
        logo_url: s.logo ?? settings.logo_url,
      })),
      get: vi.fn(async () => schoolSettings({ skin: 'escenario' })),
    });
    const skins = mockService(SkinsApiService, { list: skinList() });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [AppearanceTabComponent],
      providers: [provideTestApp(), api.provider, skins.provider, notify.provider],
    });
    const load = vi.spyOn(TestBed.inject(SessionService), 'load').mockResolvedValue();
    const setAccent = vi.spyOn(TestBed.inject(ThemeService), 'setAccent');
    const setSkin = vi.spyOn(TestBed.inject(ThemeService), 'setSkin');
    const fixture = TestBed.createComponent(AppearanceTabComponent);
    fixture.componentRef.setInput('settings', settings);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe((s) => {
      saved(s);
      fixture.componentRef.setInput('settings', s);
    });
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      tab: fixture.componentInstance as Tab,
      api: api.mock,
      skins: skins.mock,
      notify: notify.mock,
      load,
      setAccent,
      setSkin,
      saved,
    };
  }

  beforeEach(() => vi.clearAllMocks());

  it('tries out an accent colour, then saves it with a new logo and the rules', async () => {
    const { sizes } = stubImages();
    const { fixture, el, tab, api, setAccent, saved, load } = await render();
    expect(tab.dirty()).toBe(false);
    clickButton(el, '#be123c');
    expect(setAccent).toHaveBeenCalledWith('#be123c');
    await settle(fixture);
    // The bar says it is only a preview and stays in sight.
    const bar = el.querySelector<HTMLElement>('[data-testid="save-bar"]')!;
    expect(textOf(bar)).toContain('settings.appearance.unsaved');
    expect(bar.className).toContain('sticky');
    const input = el.querySelector<HTMLInputElement>('input[accept^="image/"]')!;
    Object.defineProperty(input, 'files', {
      value: [new File(['x'], 'logo.png', { type: 'image/png' })],
    });
    input.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(tab.look().logo).toBe('data:image/webp;base64,AA');
    expect(sizes).toEqual([[512, 256]]);
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith(
      // Only its own part: the rules may have changed since the page opened.
      {
        accent_color: '#be123c',
        logo: 'data:image/webp;base64,AA',
      },
    );
    expect(saved).toHaveBeenCalled();
    expect(load).toHaveBeenCalled();
    expect(tab.dirty()).toBe(false);
  });

  it("saves the skin's own colours as no accent and can remove the logo", async () => {
    const { el, tab, api, setAccent } = await render();
    el.querySelector<HTMLButtonElement>('[data-testid="skin-colours"]')!.click();
    expect(setAccent).toHaveBeenLastCalledWith(null);
    expect(tab.dirty()).toBe(true);
    tab.removeLogo();
    expect(tab.look().logo).toBeNull();
    await tab.save();
    expect(api.save).toHaveBeenCalledWith(
      expect.objectContaining({ accent_color: null, logo: null }),
    );
  });

  it('tries out a skin on the whole app and saves it', async () => {
    const { fixture, el, tab, api, setSkin } = await render();
    expect(tab.look().skin).toBe('escenario');
    expect(el.querySelector('[data-skin-id="escenario"]')!.getAttribute('aria-checked')).toBe(
      'true',
    );
    el.querySelector<HTMLButtonElement>('[data-skin-id="neon"]')!.click();
    fixture.detectChanges();
    expect(setSkin).toHaveBeenLastCalledWith('neon');
    expect(el.querySelector('[data-skin-id="neon"]')!.getAttribute('aria-checked')).toBe('true');
    expect(tab.dirty()).toBe(true);
    await tab.save();
    expect(api.save).toHaveBeenCalledWith({ skin: 'neon' });
    expect(tab.dirty()).toBe(false);
  });

  it('keeps a skin tried on while another was being saved', async () => {
    const { fixture, el, tab, api, setSkin } = await render();
    const pick = (id: string) => {
      el.querySelector<HTMLButtonElement>(`[data-skin-id="${id}"]`)!.click();
      fixture.detectChanges();
    };
    pick('neon');
    const saving = later<SchoolSettings>();
    api.save.mockReturnValueOnce(saving.promise);
    const saved = tab.save();
    pick('bosque');
    saving.resolve(schoolSettings({ skin: 'neon' }));
    await saved;
    fixture.detectChanges();
    expect(tab.look().skin).toBe('bosque');
    expect(tab.dirty()).toBe(true);
    expect(setSkin).toHaveBeenLastCalledWith('bosque');
  });

  it('tries out one mode for everyone and saves it', async () => {
    const { fixture, el, tab, api } = await render();
    const theme = TestBed.inject(ThemeService);
    el.querySelector<HTMLElement>('app-theme-lock [role="switch"]')!.click();
    await settle(fixture);
    expect(theme.lock()).toBe('light');
    expect(tab.dirty()).toBe(true);
    // Cancelling lets each person pick again.
    clickButton(el, 'common.cancel');
    await settle(fixture);
    expect(theme.lock()).toBeNull();
    expect(tab.dirty()).toBe(false);

    el.querySelector<HTMLElement>('app-theme-lock [role="switch"]')!.click();
    await settle(fixture);
    clickButton(el, 'theme.dark');
    await tab.save();
    expect(api.save).toHaveBeenCalledWith(expect.objectContaining({ theme_lock: 'dark' }));
    expect(tab.dirty()).toBe(false);
  });

  it('puts the saved look back on reset and when leaving', async () => {
    const { fixture, tab, setAccent, setSkin } = await render(schoolSettings({ skin: 'bosque' }));
    tab.setAccent('#334155');
    tab.setSkin('neon');
    tab.reset();
    expect(tab.dirty()).toBe(false);
    expect(setAccent).toHaveBeenLastCalledWith('#0f766e');
    expect(setSkin).toHaveBeenLastCalledWith('bosque');
    TestBed.inject(SessionService).school.set(
      school({
        name: 'S',
        accent_color: '#123456',
        skin: 'escenario',
      }),
    );
    fixture.destroy();
    expect(setAccent).toHaveBeenLastCalledWith('#123456');
    expect(setSkin).toHaveBeenLastCalledWith('escenario');
  });

  it('goes back to the default look when the skin it wears is removed', async () => {
    const { fixture, tab, skins, load, setSkin } = await render(schoolSettings({ skin: 'neon' }));
    expect(tab.look().skin).toBe('neon');
    skins.list.mockResolvedValue(skinList({ data: [] }));
    await fixture.debugElement.injector.get(SkinsService).load();
    await tab.skinChanged('neon');
    fixture.detectChanges();
    expect(load).toHaveBeenCalled();
    expect(setSkin).toHaveBeenLastCalledWith('escenario');
    expect(tab.look().skin).toBe('escenario');
    expect(tab.dirty()).toBe(false);
  });

  it('keeps trying out a skin when another one changes, even if reading the school fails', async () => {
    const { tab, api, load, notify, setSkin } = await render();
    tab.setSkin('neon');
    load.mockRejectedValue(new Error('offline'));
    await tab.skinChanged('bosque');
    expect(api.get).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalled();
    expect(setSkin).toHaveBeenLastCalledWith('neon');
  });

  it('says so when the skins cannot be listed', async () => {
    const { fixture, el, tab, skins } = await render();
    skins.list.mockRejectedValueOnce(new Error('x'));
    await tab['loaded'].reload();
    await settle(fixture);
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).not.toContain('common.loadFailed');
  });

  it('ignores an empty file pick and refuses bad images', async () => {
    const { tab, notify } = await render();
    const pick = (files: File[]) =>
      tab.pickLogo({ target: { files, value: 'x' } } as unknown as Event);
    await pick([]);
    expect(notify.failed).not.toHaveBeenCalled();
    await pick([new File(['x'], 'a.gif', { type: 'image/gif' })]);
    expect(notify.failed).toHaveBeenCalledWith('settings.appearance.badImage');
  });

  it('reports a failed save', async () => {
    const { tab, api, notify } = await render();
    tab.setAccent('#334155');
    api.save.mockRejectedValue(new Error('x'));
    await tab.save();
    expect(notify.error).toHaveBeenCalled();
    expect(tab.dirty()).toBe(true);
  });

  it('starts from the default look when the school has none', async () => {
    const { tab } = await render(schoolSettings({ accent_color: null, logo_url: null }));
    expect(tab.look().logo).toBeNull();
    tab.removeLogo();
    expect(tab.dirty()).toBe(false);
  });

  it('offers no logo upload in the public demo', async () => {
    const { fixture, el } = await render();
    expect(textOf(el)).toContain('settings.appearance.upload');
    TestBed.inject(SessionService).demo.set(true);
    fixture.detectChanges();
    await settle(fixture);
    expect(textOf(el)).not.toContain('settings.appearance.upload');
    expect(textOf(el)).toContain('demo.noUploads');
  });
});
