import { TranslateService } from '@ngx-translate/core';
import { termPlaces } from '../../../../../testing/waitlist.fixtures';
import { firstTerm, placeLabel } from './waitlist-places.utils';

describe('waitlist places', () => {
  const translate = {
    instant: (key: string, params?: { n: number }) => key + (params ? ` ${params.n}` : ''),
  } as unknown as TranslateService;

  it('says how many places a term has left', () => {
    expect(placeLabel(termPlaces({ free: 1 }), translate)).toBe('Autumn: waitlist.free.one 1');
    expect(placeLabel(termPlaces({ free: 2 }), translate)).toBe('Autumn: waitlist.free.other 2');
    expect(placeLabel(termPlaces(), translate)).toBe('Autumn: waitlist.full');
    expect(placeLabel(termPlaces({ capacity: null, free: null }), translate)).toBe('Autumn');
  });

  it('starts with the first term that has a place, or else the first', () => {
    const next = termPlaces({ id: 8, free: 1 });
    expect(firstTerm([termPlaces(), next])).toBe(8);
    expect(firstTerm([termPlaces({ free: null }), next])).toBe(7);
    expect(firstTerm([termPlaces(), termPlaces({ id: 8 })])).toBe(7);
    expect(firstTerm([])).toBeNull();
  });
});
