import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../../../../core/language.service';
import { SkinsApiService } from '../../../../../core/skins-api.service';
import { SkinList } from '../../../../../core/school.model';
import { SessionService } from '../../../../../core/session.service';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../../testing/providers';
import { skin, skinList } from '../../../../../../testing/skins.fixtures';
import { SkinPickerComponent } from './skin-picker.component';
import { SkinsService } from './skins.service';

describe('SkinPickerComponent', () => {
  async function render(list: SkinList = skinList(), ...answers: unknown[]) {
    const api = mockService(SkinsApiService, {
      list,
      import: skin(),
      remove: undefined,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [SkinPickerComponent],
      providers: [
        provideTestApp(),
        SkinsService,
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    await TestBed.inject(SkinsService).load();
    const fixture = TestBed.createComponent(SkinPickerComponent);
    fixture.componentRef.setInput('skin', 'bosque');
    const picked = vi.fn();
    const changed = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    fixture.componentInstance.changed.subscribe(changed);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const pick = async (files: File[]) => {
      const input = el.querySelector<HTMLInputElement>('[data-testid="skin-zip"]')!;
      Object.defineProperty(input, 'files', { value: files, configurable: true });
      input.dispatchEvent(new Event('change'));
      await settle(fixture);
    };
    return { fixture, el, api: api.mock, notify: notify.mock, picked, changed, pick };
  }

  beforeEach(() => vi.clearAllMocks());

  it('shows each skin with the chosen one marked, and picks another', async () => {
    const { el, picked } = await render();
    const cards = [...el.querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(cards.map((c) => c.dataset['skinId'])).toEqual(['escenario', 'bosque', 'neon']);
    expect(cards.map((c) => c.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    expect(textOf(cards[0])).toContain('settings.appearance.defaultSkin');
    expect(textOf(cards[2])).toContain('Bright.');
    cards[2].click();
    expect(picked).toHaveBeenCalledWith('neon');
  });

  it('adds a skin from a ZIP and tries it on', async () => {
    const { api, notify, picked, changed, pick } = await render();
    await pick([]);
    expect(api.import).not.toHaveBeenCalled();
    await pick([new File(['x'], 'neon.zip')]);
    expect(changed).toHaveBeenCalledWith('neon');
    expect(picked).toHaveBeenCalledWith('neon');
    expect(notify.success).toHaveBeenCalledWith('settings.appearance.skinAdded', { name: 'Neon' });
  });

  it('says why a ZIP was refused', async () => {
    const { api, notify, picked, pick } = await render();
    const refused = new Error('no skin.json');
    api.import.mockRejectedValue(refused);
    await pick([new File(['x'], 'neon.zip')]);
    expect(notify.error).toHaveBeenCalledWith(refused);
    expect(picked).not.toHaveBeenCalled();
  });

  it('removes a skin the school added, once it is sure', async () => {
    const { fixture, el, api, changed } = await render(skinList(), false, true);
    const bins = el.querySelectorAll('[aria-label="settings.appearance.removeSkinNamed"]');
    expect(bins).toHaveLength(1);
    clickButton(el, 'removeSkinNamed');
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();
    clickButton(el, 'removeSkinNamed');
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith('neon');
    expect(changed).toHaveBeenCalledWith('neon');
  });

  it('names the folders that cannot be used, and says so when ZIPs cannot be opened', async () => {
    const { el } = await render(
      skinList({ problems: [{ folder: 'x', problem: 'No.' }], can_import: false }),
    );
    expect(textOf(el)).toContain('settings.appearance.skinProblem');
    expect(textOf(el)).toContain('settings.appearance.noZip');
    expect(el.querySelector('[data-testid="skin-zip"]')).toBeNull();
  });

  it('changes nothing on the server in the public demo', async () => {
    const { fixture, el } = await render();
    TestBed.inject(SessionService).demo.set(true);
    await settle(fixture);
    expect(textOf(el)).toContain('demo.noUploads');
    expect(el.querySelector('[data-testid="skin-zip"]')).toBeNull();
    expect(el.querySelector('[aria-label="settings.appearance.removeSkinNamed"]')).toBeNull();
  });

  it('links to the guide in the language of the interface', async () => {
    const { fixture, el } = await render();
    const href = () => el.querySelector('a')!.getAttribute('href');
    expect(href()).toBe('guides/es/skins.html');
    TestBed.inject(LanguageService).use('en');
    await settle(fixture);
    expect(href()).toBe('guides/en/skins.html');
  });
});
