import { badge, board, schoolAward } from '../../../testing/achievements.fixtures';
import {
  boardOf,
  chipOf,
  earnedMedals,
  medalOf,
  schoolMedal,
  shelf,
  unseenMedals,
} from './badge.utils';

describe('badge utils', () => {
  it('puts the step reached on a badge, or how many times', () => {
    expect(chipOf(badge())).toBe('10');
    expect(chipOf(badge(), 1)).toBe('1');
    expect(chipOf(badge({ kind: 'repeat', earned: [{ step: 1, earned_on: '2026-09-29' }] }))).toBe(
      '',
    );
    expect(chipOf(badge({ kind: 'repeat' }), 3)).toBe('×3');
    expect(chipOf(badge({ kind: 'once' }))).toBe('');
    expect(chipOf(badge({ earned: [] }))).toBe('');
  });

  it('draws a badge of the app in the colour of its family', () => {
    expect(medalOf(badge({ key: 'weeks', family: 'steady' }))).toEqual({
      ref: 'weeks',
      icon: 'iconoirFireFlame',
      tone: 'mint',
      chip: '10',
      name: 'badges.names.weeks',
      literal: false,
      earned: true,
      on: '2026-11-03',
    });
    expect(medalOf(badge(), 1).on).toBe('2026-09-01');
    expect(medalOf(badge({ key: 'future', earned: [] }))).toMatchObject({
      icon: 'iconoirMedal',
      earned: false,
      on: null,
    });
  });

  it('draws a badge of the school with its own name, picture and colour', () => {
    expect(schoolMedal(schoolAward())).toMatchObject({
      ref: 'school:7',
      icon: 'iconoirStar',
      tone: 'peach',
      name: 'Student of the month',
      literal: true,
    });
    expect(schoolMedal(schoolAward({ icon: 'gone' })).icon).toBe('iconoirStar');
  });

  it('lists what they have, the latest first', () => {
    expect(earnedMedals(board()).map((m) => m.ref)).toEqual([
      'school:7',
      'rescue',
      'full_month',
      'classes',
      'weeks',
    ]);
  });

  it('shows what is new once per badge, at the step just reached', () => {
    const unseen = [
      { ref: 'classes', step: 1 },
      { ref: 'classes', step: 10 },
      { ref: 'school:7', step: 0 },
      { ref: 'school:99', step: 0 },
      { ref: 'gone', step: 1 },
    ];
    expect(unseenMedals(board({ unseen })).map((m) => `${m.ref} ${m.chip}`)).toEqual([
      'classes 10',
      'school:7 ',
    ]);
  });

  it('puts the pinned badges first on the shelf, or else the latest', () => {
    expect(
      shelf(board())
        .slice(0, 3)
        .map((m) => m.ref),
    ).toEqual(['school:7', 'rescue', 'full_month']);
    expect(shelf(board({ pinned: ['weeks', 'gone', 'classes'] })).map((m) => m.ref)).toEqual([
      'weeks',
      'classes',
    ]);
  });

  it('tells a full board from achievements off or hidden', () => {
    expect(boardOf(null)).toBeNull();
    expect(boardOf({ enabled: false })).toBeNull();
    expect(boardOf({ enabled: true, hidden: true } as never)).toBeNull();
    expect(boardOf(board())?.total).toBe(9);
  });
});
