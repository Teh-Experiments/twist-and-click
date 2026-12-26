import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';

/** The app's languages; `flag` is a drawing in flag-icons.config.ts. */
export const LANGUAGES = [
  { code: 'es', label: 'Español', flag: 'flagSpain' },
  { code: 'en', label: 'English', flag: 'flagUnitedKingdom' },
  { code: 'fr', label: 'Français', flag: 'flagFrance' },
  { code: 'de', label: 'Deutsch', flag: 'flagGermany' },
] as const;

const STORAGE_KEY = 'tc.lang';
/** The language this device showed last, chosen or not: the best guess at start-up. */
const LAST_KEY = 'tc.lang.last';

/** Picks and switches the interface language. Translation files live in public/i18n. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);

  readonly current = signal<string>('es');
  readonly available = LANGUAGES;

  /**
   * Order of preference: the user's own choice, the language chosen on this
   * device, the browser's, then the school's default language.
   */
  async init(userLocale: string | null | undefined, schoolLocale: string | null | undefined) {
    const stored = localStorage.getItem(STORAGE_KEY);
    await this.use(userLocale || stored || this.browser() || schoolLocale || 'es', false);
  }

  /**
   * Starts loading the language this device used last while the session
   * loads, so start-up waits for one request at a time instead of two in a row.
   */
  preload(): void {
    this.translate.reloadLang(
      this.pick(
        localStorage.getItem(STORAGE_KEY) ||
          localStorage.getItem(LAST_KEY) ||
          this.browser() ||
          'es',
      ),
    );
  }

  async use(code: string, remember = true): Promise<void> {
    const lang = this.pick(code);
    if (remember) localStorage.setItem(STORAGE_KEY, lang);
    localStorage.setItem(LAST_KEY, lang);
    document.documentElement.lang = lang;
    this.current.set(lang);
    await firstValueFrom(this.translate.use(lang));
  }

  /** The first of the browser's languages the app has. */
  private browser(): string | undefined {
    const wanted = (navigator.languages ?? []).map((l) => l.slice(0, 2).toLowerCase());
    return wanted.find((l) => this.available.some((a) => a.code === l));
  }

  private pick(code: string): string {
    return this.available.some((l) => l.code === code) ? code : 'es';
  }
}
