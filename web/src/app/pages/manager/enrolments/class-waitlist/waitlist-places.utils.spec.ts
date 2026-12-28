import { TranslateService } from '@ngx-translate/core';
import { termPlaces, waitlistEntry } from '../../../../../testing/waitlist.fixtures';
import { firstTerm, fullFor, placeLabel, termsFor } from './waitlist-places.utils';

describe('waitlist places', () => {
  const translate = {
    instant: (key: string, params?: { n?: number; places?: string }) =>
      key + (params ? ` ${params.n ?? params.places}` : ''),
  } as unknown as TranslateService;

  it('says how many places a term has left', () => {
    expect(placeLabel(termPlaces({ free: 1 }), translate)).toBe('Autumn: waitlist.free.one 1');
    expect(placeLabel(termPlaces({ free: 2 }), translate)).toBe('Autumn: waitlist.free.other 2');
    expect(placeLabel(termPlaces(), translate)).toBe('Autumn: waitlist.full');
    expect(placeLabel(termPlaces({ capacity: null, free: null }), translate)).toBe('Autumn');
    expect(placeLabel(termPlaces({ free: 2, full_for: ['follower'] }), translate)).toBe(
      'Autumn: waitlist.noneFor.follower waitlist.free.other 2',
    );
  });

  it('says how many of the places taken are only expected to be', () => {
    expect(placeLabel(termPlaces({ expected: 1 }), translate)).toBe(
      'Autumn: waitlist.full, waitlist.expected.one 1',
    );
    expect(placeLabel(termPlaces({ expected: 4, free: 2 }), translate)).toBe(
      'Autumn: waitlist.free.other 2, waitlist.expected.other 4',
    );
  });

  it('leaves out the terms where they are in the class already', () => {
    const terms = [termPlaces(), termPlaces({ id: 8 })];
    expect(termsFor(waitlistEntry(), terms).map((t) => t.id)).toEqual([7, 8]);
    expect(termsFor(waitlistEntry({ in_terms: [7] }), terms).map((t) => t.id)).toEqual([8]);
  });

  it('is full for one role while the other has places', () => {
    const term = termPlaces({ free: 2, full_for: ['follower'] });
    expect(fullFor(term, 'follower')).toBe(true);
    expect(fullFor(term, 'leader')).toBe(false);
    expect(fullFor(term, null)).toBe(false);
    expect(fullFor(termPlaces(), null)).toBe(true);
  });

  it('starts with the first term that has a place, or else the first', () => {
    const next = termPlaces({ id: 8, free: 1 });
    expect(firstTerm([termPlaces(), next], 'follower')).toBe(8);
    expect(firstTerm([termPlaces({ free: null }), next], 'follower')).toBe(7);
    expect(firstTerm([termPlaces(), termPlaces({ id: 8 })], 'follower')).toBe(7);
    // A place for a leader is none for a follower.
    const forLeaders = termPlaces({ free: 2, full_for: ['follower'] });
    expect(firstTerm([forLeaders, next], 'follower')).toBe(8);
    expect(firstTerm([forLeaders, next], 'leader')).toBe(7);
    expect(firstTerm([], 'follower')).toBeNull();
  });
});
