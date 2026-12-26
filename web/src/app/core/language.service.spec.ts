import { TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import de from '../../../public/i18n/de.json';
import en from '../../../public/i18n/en.json';
import es from '../../../public/i18n/es.json';
import fr from '../../../public/i18n/fr.json';
import { APP_ICONS } from './icons.config';
import { LANGUAGES, LanguageService } from './language.service';

describe('LanguageService', () => {
  let service: LanguageService;
  let translate: TranslateService;

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-PT']);
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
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
