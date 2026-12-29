import {
  MyClass,
  MyClassDate,
  MyClassDetail,
  MyClassStats,
  MyClasses,
  PastClass,
} from '../app/core/models/student-classes.model';
import { ScheduleChange } from '../app/core/school.model';
import { classSummary, enrolment, inHours, studentSession } from './fixtures';

/** Example data of a student's "My classes" for tests. */

export function myClassStats(over: Partial<MyClassStats> = {}): MyClassStats {
  return {
    held: 9,
    danced: 7,
    attendance: 0.7778,
    minutes: 420,
    notices: 1,
    late: 1,
    left: 3,
    ...over,
  };
}

export function myClass(over: Partial<MyClass> = {}): MyClass {
  return {
    enrolment: enrolment(),
    change: null,
    next: studentSession(),
    stats: myClassStats(),
    dates: [
      { id: 1, date: '2026-12-01', state: 'danced' },
      { id: 2, date: '2026-12-08', state: 'notice' },
      { id: 3, date: '2026-12-15', state: 'no_show' },
      { id: 4, date: '2026-12-22', state: 'cancelled' },
      { id: 5, date: '2026-12-29', state: 'ahead' },
      { id: 6, date: '2027-01-05', state: 'away' },
    ],
    ...over,
  };
}

/** Thursdays in the small room from February. */
export const scheduleChange: ScheduleChange = {
  from_date: '2027-02-04',
  weekday: 4,
  starts_at: '20:30',
  duration_minutes: 60,
  room: { id: 5, name: 'Small' },
};

export function pastClass(over: Partial<PastClass> = {}): PastClass {
  return {
    class: classSummary({ id: 12, level: { id: 2, name: 'Taster', position: 0 } }),
    term: { id: 3, name: 'Spring' },
    from: '2026-01-01',
    until: '2026-06-30',
    held: 20,
    danced: 18,
    attendance: 0.9,
    minutes: 1080,
    ...over,
  };
}

export function myClasses(over: Partial<MyClasses> = {}): MyClasses {
  return {
    current: [myClass()],
    past: [pastClass()],
    absence_limit: null,
    timezone: 'Europe/Madrid',
    ...over,
  };
}

/** A date to come; pass an outcome and past times for one held. */
export function myClassDate(over: Partial<MyClassDate> = {}): MyClassDate {
  return { ...studentSession(), outcome: null, ...over };
}

export const heldDate = (over: Partial<MyClassDate> = {}): MyClassDate =>
  myClassDate({
    starts_at: inHours(-49),
    ends_at: inHours(-48),
    can_report: false,
    outcome: 'danced',
    ...over,
  });

export function myClassDetail(over: Partial<MyClassDetail> = {}): MyClassDetail {
  return {
    enrolment: enrolment(),
    change: null,
    stats: myClassStats(),
    sessions: [heldDate({ id: 1, date: '2026-12-15' }), myClassDate({ id: 2 })],
    terms: [
      {
        id: 7,
        name: 'Autumn',
        starts_on: '2026-10-01',
        held: 9,
        danced: 7,
        attendance: 0.7778,
        minutes: 420,
      },
      {
        id: 6,
        name: 'Summer',
        starts_on: '2026-07-01',
        held: 4,
        danced: 4,
        attendance: 1,
        minutes: 240,
      },
    ],
    all_time: { since: '2026-07-07', held: 13, danced: 11, attendance: 0.8462, minutes: 660 },
    absence_limit: null,
    timezone: 'Europe/Madrid',
    ...over,
  };
}
