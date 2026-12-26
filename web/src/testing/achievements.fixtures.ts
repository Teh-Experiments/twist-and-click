import { computed, signal } from '@angular/core';
import { BadgeBoard, BadgeState, SchoolAward } from '../app/core/models/achievements.model';
import { StudentBadgesService } from '../app/core/student-badges.service';

/** Fixtures for badges. Today is Monday 2027-01-18. */

export function badge(over: Partial<BadgeState> = {}): BadgeState {
  return {
    key: 'classes',
    family: 'showing_up',
    kind: 'steps',
    steps: [1, 10, 25, 50, 100, 250, 500],
    surprise: false,
    earned: [
      { step: 1, earned_on: '2026-09-01' },
      { step: 10, earned_on: '2026-11-03' },
    ],
    progress: { value: 22, target: 25 },
    ...over,
  };
}

export function schoolAward(over: Partial<SchoolAward> = {}): SchoolAward {
  return {
    id: 7,
    badge_id: 2,
    name: 'Student of the month',
    description: 'For the one who lifts the class',
    icon: 'star',
    tone: 'peach',
    note: 'Great energy',
    awarded_on: '2027-01-10',
    ...over,
  };
}

/**
 * A student with four of the app's badges earned (classes, weeks in a row,
 * full month three times, a surprise rescue), two still to earn, one
 * surprise to find and one badge from the school.
 */
export function board(over: Partial<BadgeBoard> = {}): BadgeBoard {
  return {
    enabled: true,
    hidden: false,
    families: ['showing_up', 'steady', 'team_player', 'exploring', 'growing', 'loyalty'],
    run: { current: 9, longest: 10, paused: false },
    since: '2026-09-01',
    total: 9,
    badges: [
      badge(),
      badge({
        key: 'weeks',
        family: 'steady',
        steps: [4, 8, 12, 26, 52],
        earned: [
          { step: 4, earned_on: '2026-09-22' },
          { step: 8, earned_on: '2026-10-20' },
        ],
        progress: { value: 9, target: 12 },
      }),
      badge({
        key: 'full_month',
        family: 'steady',
        kind: 'repeat',
        steps: [],
        earned: [
          { step: 1, earned_on: '2026-09-29' },
          { step: 2, earned_on: '2026-10-27' },
          { step: 3, earned_on: '2026-12-29' },
        ],
        progress: null,
      }),
      badge({
        key: 'rescue',
        family: 'team_player',
        steps: [1, 5],
        surprise: true,
        earned: [{ step: 1, earned_on: '2027-01-05' }],
        progress: { value: 1, target: 5 },
      }),
      badge({
        key: 'both_roles',
        family: 'exploring',
        kind: 'once',
        steps: [],
        earned: [],
        progress: null,
      }),
      badge({
        key: 'anniversary',
        family: 'loyalty',
        steps: [1, 2, 3, 5],
        earned: [],
        progress: { value: 0, target: 1 },
      }),
    ],
    secrets: 1,
    school: [schoolAward()],
    unseen: [],
    pinned: [],
    ...over,
  };
}

/** A stand-in for StudentBadgesService holding a board (or none), with its actions recorded. */
export function mockBadges(start: BadgeBoard | null = board(), on = true) {
  const current = signal<BadgeBoard | null>(start);
  const hidden = signal(false);
  const mock = {
    on: signal(on),
    hidden,
    board: computed(() => (hidden() ? null : current())),
    load: vi.fn().mockResolvedValue(undefined),
    seen: vi.fn().mockResolvedValue(undefined),
    togglePin: vi.fn().mockResolvedValue(undefined),
    setHidden: vi.fn((value: boolean) => {
      hidden.set(value);
      return Promise.resolve();
    }),
  };
  return { provider: { provide: StudentBadgesService, useValue: mock }, mock, current };
}
