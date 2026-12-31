import { TestBed } from '@angular/core/testing';
import { TranslateLoader, TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Subject, of, throwError } from 'rxjs';
import de from '../../../public/i18n/de.json';
import en from '../../../public/i18n/en.json';
import es from '../../../public/i18n/es.json';
import fr from '../../../public/i18n/fr.json';
import { APP_ICONS } from './icons.config';
import { LANGUAGES, LanguageService } from './language.service';
import { NotifyService } from './notify.service';

describe('LanguageService', () => {
  let service: LanguageService;
  let translate: TranslateService;
  const texts = vi.fn();
  const notify = { error: vi.fn(), failed: vi.fn() };

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
    notify.error.mockClear();
    texts.mockReset().mockImplementation((lang: string) => of({ hello: `hello-${lang}` }));
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-PT']);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({
          loader: { provide: TranslateLoader, useValue: { getTranslation: texts } },
        }),
        { provide: NotifyService, useValue: notify },
      ],
    });
    service = TestBed.inject(LanguageService);
    translate = TestBed.inject(TranslateService);
  });

  afterEach(() => vi.restoreAllMocks());

  it("prefers the user's own language", async () => {
    localStorage.setItem('tc.lang', 'es');
    await service.init('en', 'es');
    expect(service.current()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(translate.getCurrentLang()).toBe('en');
  });

  it('then the language chosen on this device, then the school default', async () => {
    localStorage.setItem('tc.lang', 'en');
    await service.init(null, 'es');
    expect(service.current()).toBe('en');
    localStorage.clear();
    await service.init(undefined, 'en');
    expect(service.current()).toBe('en');
    await service.init(null, null);
    expect(service.current()).toBe('es');
  });

  it('goes on without it when the browser keeps nothing', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    });
    service.preload();
    await service.init(null, 'en');
    expect(service.current()).toBe('en');
  });

  it("follows the browser's language before the school's", async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt', 'en-GB', 'es']);
    await service.init(null, 'es');
    expect(service.current()).toBe('en');
  });

  it('does not remember the language picked at start-up', async () => {
    await service.init(null, 'en');
    expect(localStorage.getItem('tc.lang')).toBeNull();
  });

  it('remembers a language the user switches to', async () => {
    await service.use('en');
    expect(localStorage.getItem('tc.lang')).toBe('en');
  });

  it('falls back to Spanish for unknown languages', async () => {
    await service.use('pt');
    expect(service.current()).toBe('es');
  });

  it('preloads the language this device showed last, or its own choice first', () => {
    const reload = vi.spyOn(translate, 'reloadLang');
    service.preload();
    expect(reload).toHaveBeenLastCalledWith('es');

    localStorage.setItem('tc.lang.last', 'en');
    service.preload();
    expect(reload).toHaveBeenLastCalledWith('en');

    localStorage.setItem('tc.lang', 'es');
    service.preload();
    expect(reload).toHaveBeenLastCalledWith('es');
  });

  it('remembers the language shown, even one not chosen', async () => {
    await service.init(null, 'en');
    expect(localStorage.getItem('tc.lang.last')).toBe('en');
  });

  describe('when the texts of a language do not come', () => {
    const without = (missing: string) =>
      texts.mockImplementation((lang: string) =>
        lang === missing ? throwError(() => new Error('offline')) : of({ hello: `hello-${lang}` }),
      );

    it('stays in the one it was, and says so', async () => {
      await service.use('es');
      without('en');
      expect(await service.use('en')).toBe(false);
      expect(translate.instant('hello')).toBe('hello-es');
      expect(service.current()).toBe('es');
      expect(document.documentElement.lang).toBe('es');
      expect(localStorage.getItem('tc.lang')).toBe('es');
      expect(notify.failed).toHaveBeenCalledWith('common.loadFailed');
    });

    it('takes them the next time', async () => {
      await service.use('es');
      without('en');
      await service.use('en');
      without('nothing');
      expect(await service.use('en')).toBe(true);
      expect(translate.instant('hello')).toBe('hello-en');
    });

    it('starts in the preloaded one', async () => {
      without('fr');
      service.preload();
      await service.init('fr', 'es');
      expect(service.current()).toBe('es');
      expect(translate.instant('hello')).toBe('hello-es');
      expect(notify.error).not.toHaveBeenCalled();
    });

    it('starts in another when the preloaded one is the one missing', async () => {
      localStorage.setItem('tc.lang', 'fr');
      without('fr');
      service.preload();
      await service.init(null, 'fr');
      expect(translate.instant('hello')).toBe('hello-es');
      // Theirs again as soon as it can be loaded.
      expect(localStorage.getItem('tc.lang')).toBe('fr');
    });

    it('still starts without any', async () => {
      texts.mockReturnValue(throwError(() => new Error('offline')));
      service.preload();
      await expect(service.init(null, 'es')).resolves.toBeUndefined();
    });
  });

  it('shows the last one chosen, whichever comes first', async () => {
    await service.use('es');
    const slow = new Subject<object>();
    texts.mockImplementation((lang: string) => (lang === 'fr' ? slow : of({ hello: 'hello-en' })));
    const french = service.use('fr');
    await service.use('en');
    slow.next({ hello: 'hello-fr' });
    slow.complete();
    await french;
    expect(service.current()).toBe('en');
    expect(localStorage.getItem('tc.lang')).toBe('en');
    expect(translate.instant('hello')).toBe('hello-en');
  });

  it('has a flag of its own for each language', () => {
    const drawings = LANGUAGES.map((l) => APP_ICONS[l.flag]);
    expect(drawings.every((d) => d?.startsWith('<svg'))).toBe(true);
    expect(new Set(drawings).size).toBe(LANGUAGES.length);
  });

  // There is no fallback language: a key missing from one file would show as the key.
  describe('translation files', () => {
    const files: Record<string, object> = { es, en, fr, de };
    const texts = (o: object, prefix = ''): [string, string][] =>
      Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === 'object' ? texts(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]],
      );
    const names = (text: string) => [...new Set(text.match(/{{\s*\w+\s*}}/g))].sort();

    it('has one for each language', () => {
      expect(Object.keys(files)).toEqual(LANGUAGES.map((l) => l.code));
    });

    it.each(['es', 'fr', 'de'])(
      'has the same keys and values to fill in as English: %s',
      (code) => {
        const english = new Map(texts(en));
        const other = texts(files[code]);
        expect(other.map(([key]) => key).sort()).toEqual([...english.keys()].sort());
        // The French "one" is for zero too, so it takes the number that "other" does.
        const plural = (key: string) => english.get(key.replace(/\.one$/, '.other'))!;
        const different = other.filter(
          ([key, text]) =>
            names(text).join() !== names(english.get(key)!).join() &&
            !(code === 'fr' && names(text).join() === names(plural(key)).join()),
        );
        expect(different).toEqual([]);
      },
    );
  });
});
