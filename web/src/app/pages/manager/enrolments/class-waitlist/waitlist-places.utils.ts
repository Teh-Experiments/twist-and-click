import { TranslateService } from '@ngx-translate/core';
import { TermPlaces } from '../../../../core/school.model';
import { countKey } from '../../../../shared/labels.utils';

/** "Winter: 2 places free", "Winter: full", or only the term for a room without a capacity. */
export function placeLabel(t: TermPlaces, translate: TranslateService): string {
  if (t.free === null) return t.name;
  const places: string = t.free
    ? translate.instant(countKey('waitlist.free', t.free), { n: t.free })
    : translate.instant('waitlist.full');
  return `${t.name}: ${places}`;
}

/** Where a place is given unless the manager says otherwise: the first term that has one. */
export function firstTerm(terms: TermPlaces[]): number | null {
  return (terms.find((t) => t.free !== 0) ?? terms[0])?.id ?? null;
}
