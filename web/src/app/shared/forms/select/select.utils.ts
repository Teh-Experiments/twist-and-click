import { LanguageService } from '../../../core/language.service';
import { SelectOption } from './select.component';

/** Options for an <app-select> from a list of records, such as terms by id and name. */
export function optionsFrom<T, V>(
  items: readonly T[],
  value: (item: T) => V,
  label: (item: T) => string,
): SelectOption<V>[] {
  return items.map((item) => ({ value: value(item), label: label(item) }));
}

/** The app's languages, each with its flag. */
export function languageOptions(languages: LanguageService['available']): SelectOption<string>[] {
  return languages.map((l) => ({ value: l.code, label: l.label, flag: l.flag }));
}

/** Options whose text is a translation key built from each value, such as "roles.leader". */
export function keyedOptions<V extends string | number>(
  values: readonly V[],
  prefix: string,
): SelectOption<V>[] {
  return values.map((value) => ({ value, key: `${prefix}${value}` }));
}
