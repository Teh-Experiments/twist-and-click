import { MyLevels } from '../app/core/models/levels.model';
import { ActivityItem, ProgressSummary, StudentProgress } from '../app/core/models/progress.model';

/** Fixtures for the student's progress page. Today is Monday 2027-01-18. */

export function progressSummary(over: Partial<ProgressSummary> = {}): ProgressSummary {
  return {
    held: 4,
    own_danced: 3,
    attendance: 0.75,
    danced: 5,
    minutes: 300,
    spots: 1,
    recoveries: 1,
    notices: 0,
    late: 1,
    ...over,
  };
}

export function activityItem(over: Partial<ActivityItem> = {}): ActivityItem {
  return {
    date: '2027-01-05',
    kind: 'class',
    outcome: 'danced',
    discipline: { id: 1, name: 'Lindy hop', colour: null },
    level: 'Intermediate',
    start: '19:00',
    ...over,
  };
}

/** Four weeks: Lindy hop (1) and Balboa (2), a covered spot, a recovery, a late notice and a holiday. */
export function progress(over: Partial<StudentProgress> = {}): StudentProgress {
  return {
    period: 'term',
    term: { id: 1, name: 'January' },
    summary: progressSummary(),
    previous: { name: 'December', ...progressSummary({ held: 5, own_danced: 4, attendance: 0.8 }) },
    disciplines: [
      { id: 1, name: 'Lindy hop', danced: 3, minutes: 180, colour: null },
      { id: 2, name: 'Balboa', danced: 1, minutes: 60, colour: null },
    ],
    roles: { leader: 1, follower: 3, both: 0 },
    activity: {
      from: '2026-12-28',
      to: '2027-01-18',
      days: [
        activityItem(),
        activityItem({
          kind: 'spot',
          discipline: { id: 2, name: 'Balboa', colour: null },
          level: 'Beginners',
          start: '20:30',
        }),
        activityItem({ date: '2027-01-07', level: 'Beginners' }),
        activityItem({
          date: '2027-01-08',
          kind: 'recovery',
          discipline: null,
          level: null,
          start: null,
        }),
        activityItem({ date: '2027-01-12' }),
        activityItem({ date: '2027-01-14', outcome: 'late' }),
      ],
      holidays: [{ name: 'New year', starts_on: '2027-01-01', ends_on: '2027-01-01' }],
    },
    weeks: [
      { week: '2026-12-28', danced: 0, minutes: 0, parts: [] },
      {
        week: '2027-01-04',
        danced: 4,
        minutes: 180,
        parts: [
          { id: 0, danced: 1 },
          { id: 1, danced: 2 },
          { id: 2, danced: 1 },
        ],
      },
      { week: '2027-01-11', danced: 1, minutes: 60, parts: [{ id: 1, danced: 1 }] },
      { week: '2027-01-18', danced: 0, minutes: 0, parts: [] },
    ],
    styles: [
      { id: 1, name: 'Lindy hop', colour: null },
      { id: 2, name: 'Balboa', colour: null },
    ],
    bests: {
      since: '2026-09-15',
      danced: 40,
      minutes: 2430,
      busiest_week: { week: '2027-01-04', danced: 4 },
      best_term: { name: 'Autumn', held: 24, attendance: 0.9167 },
    },
    goal: null,
    ...over,
  };
}

/**
 * "My levels": Lindy hop led in the last of three levels (after Beginners)
 * and followed in the first; Solo jazz, danced alone and left in December.
 */
export function myLevels(): MyLevels {
  const level = (id: number, name: string) => ({ id, name });
  return {
    styles: [
      {
        discipline: { id: 1, name: 'Lindy hop', colour: null },
        ladder: [level(1, 'Beginners'), level(2, 'Intermediate'), level(3, 'Advanced')],
        active: true,
        roles: [
          {
            role: 'leader',
            active: true,
            level: level(3, 'Advanced'),
            step: 3,
            since: '2027-01-01',
            steps: [
              {
                level: level(1, 'Beginners'),
                step: 1,
                since: '2026-09-15',
                until: '2026-12-15',
                current: false,
              },
              {
                level: level(3, 'Advanced'),
                step: 3,
                since: '2027-01-01',
                until: null,
                current: true,
              },
            ],
          },
          {
            role: 'follower',
            active: true,
            level: level(1, 'Beginners'),
            step: 1,
            since: '2027-01-01',
            steps: [
              {
                level: level(1, 'Beginners'),
                step: 1,
                since: '2027-01-01',
                until: null,
                current: true,
              },
            ],
          },
        ],
      },
      {
        discipline: { id: 2, name: 'Solo jazz', colour: null },
        ladder: [level(9, 'Open')],
        active: false,
        roles: [
          {
            role: null,
            active: false,
            level: level(9, 'Open'),
            step: 1,
            since: '2026-10-01',
            steps: [
              {
                level: level(9, 'Open'),
                step: 1,
                since: '2026-10-01',
                until: '2026-12-20',
                current: false,
              },
            ],
          },
        ],
      },
    ],
  };
}
