import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { keepHere, readKept } from './device-storage.utils';
import { NotifyService } from './notify.service';

/** The app's languages; `flag` is a drawing in flag-icons.config.ts. */
export const LANGUAGES = [
  { code: 'es', label: 'Español', flag: 'flagSpain' },
  { code: 'en', label: 'English', flag: 'flagUnitedKingdom' },
  { code: 'fr', label: 'Français', flag: 'flagFrance' },
  { code: 'de', label: 'Deutsch', flag: 'flagGermany' },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];

const STORAGE_KEY = 'tc.lang';
/** The language this device showed last, chosen or not: the best guess at start-up. */
const LAST_KEY = 'tc.lang.last';

/** Picks and switches the interface language. Translation files live in public/i18n. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  private readonly notify = inject(NotifyService);

  readonly current = signal<string>('es');
  readonly available = LANGUAGES;

  /**
   * For a `computed` whose texts are read with `translate.instant`, which it
   * can't see change: with this it runs again in the new language.
   */
  follow(): void {
    this.current();
  }

  /**
   * Order of preference: the user's own choice, the language chosen on this
   * device, the browser's, then the school's default language.
   */
  async init(userLocale: string | null | undefined, schoolLocale: string | null | undefined) {
    const stored = readKept(STORAGE_KEY);
    const wanted = userLocale || stored || this.browser() || schoolLocale || 'es';
    // Better another language than no texts at all, first the preloaded one.
    const others = [this.guess(), ...this.available.map((l) => l.code)];
    for (const code of new Set([this.pick(wanted), ...others]))
      if (await this.use(code, false)) return;
  }

  /**
   * Starts loading the language this device used last while the session
   * loads, so start-up waits for one request at a time instead of two in a row.
   */
  preload(): void {
    this.translate.reloadLang(this.guess());
  }

  /**
   * Shows the app in a language, one the person chose unless `remember` is false.
   * False when its texts could not be loaded: then everything stays in the
   * language it was, on this device too, and whoever chose it is told.
   */
  async use(code: string, remember = true): Promise<boolean> {
    const lang = this.pick(code);
    try {
      await firstValueFrom(this.translate.use(lang));
    } catch {
      if (remember) this.notify.failed('common.loadFailed');
      return false;
    }
    // Another one was chosen while this one loaded.
    if (this.translate.getCurrentLang() !== lang) return true;
    if (remember) keepHere(STORAGE_KEY, lang);
    keepHere(LAST_KEY, lang);
    document.documentElement.lang = lang;
    this.current.set(lang);
    return true;
  }

  /** The language to preload, before knowing who is logged in. */
  private guess(): string {
    return this.pick(readKept(STORAGE_KEY) || readKept(LAST_KEY) || this.browser() || 'es');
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
