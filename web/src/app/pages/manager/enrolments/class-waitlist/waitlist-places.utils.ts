import { TranslateService } from '@ngx-translate/core';
import { DanceRole, TermPlaces } from '../../../../core/school.model';
import { countKey } from '../../../../shared/labels.utils';

/**
 * "Winter: 2 places free", "Winter: 2 places free, none for followers",
 * "Winter: full", or only the term for a room without a capacity.
 */
export function placeLabel(t: TermPlaces, translate: TranslateService): string {
  if (t.free === null) return t.name;
  const places: string = t.free
    ? translate.instant(countKey('waitlist.free', t.free), { n: t.free })
    : translate.instant('waitlist.full');
  // With places left, only one of the two roles can be out of them.
  return t.free && t.full_for.length
    ? `${t.name}: ${translate.instant('waitlist.noneFor.' + t.full_for[0], { places })}`
    : `${t.name}: ${places}`;
}

/** Is there no place left for someone of this role? */
export function fullFor(t: TermPlaces, role: DanceRole | null): boolean {
  return t.free === 0 || (!!role && t.full_for.includes(role));
}

/** Where a place is given unless the manager says otherwise: the first term that has one for their role. */
export function firstTerm(terms: TermPlaces[], role: DanceRole | null): number | null {
  return (terms.find((t) => !fullFor(t, role)) ?? terms[0])?.id ?? null;
}
