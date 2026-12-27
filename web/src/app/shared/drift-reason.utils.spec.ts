import { driftText } from './drift-reason.utils';

describe('driftText', () => {
  it('says each sign with its figures, shares as percentages', () => {
    expect(driftText({ kind: 'missed_row', count: 4 })).toEqual({
      key: 'drifting.reasons.missed_row',
      params: { n: 4 },
    });
    expect(driftText({ kind: 'falling', before: 0.904, now: 0.4 })).toEqual({
      key: 'drifting.reasons.falling',
      params: { now: 40, before: 90 },
    });
    expect(driftText({ kind: 'not_renewed', term: 'Spring' })).toEqual({
      key: 'drifting.reasons.not_renewed',
      params: { term: 'Spring' },
    });
    expect(driftText({ kind: 'not_back', term: 'Autumn' }).key).toBe('drifting.reasons.not_back');
  });
});
