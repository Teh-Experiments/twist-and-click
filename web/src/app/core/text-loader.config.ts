import { TranslateLoader } from '@ngx-translate/core';
import { defer, map } from 'rxjs';
import { LanguageCode } from './language.service';

/**
 * The texts of each language, in a file of their own that the build names after
 * what it says (chunk-AB12CD34.js), like the pages. So new code always asks for
 * its own texts: with one address for every version, a browser that reopens a
 * tab after an update takes the old file it kept, and shows the names of the
 * texts that came later.
 */
const TEXTS: Record<LanguageCode, () => Promise<{ default: object }>> = {
  es: () => import('../../../public/i18n/es.json'),
  en: () => import('../../../public/i18n/en.json'),
  fr: () => import('../../../public/i18n/fr.json'),
  de: () => import('../../../public/i18n/de.json'),
};

export const provideTexts = () => ({
  provide: TranslateLoader,
  useValue: {
    getTranslation: (lang: LanguageCode) => defer(TEXTS[lang]).pipe(map((file) => file.default)),
  },
});
