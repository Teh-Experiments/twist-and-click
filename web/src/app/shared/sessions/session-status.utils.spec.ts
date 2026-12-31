import { RoleTally, SessionCounts } from '../../core/school.model';
import { classSummary, counts, session } from '../../../testing/fixtures';
import {
  comingText,
  hasEnded,
  hasStarted,
  isFinished,
  sessionStatus,
} from './session-status.utils';

describe('sessionStatus', () => {
  it('shows cancelled sessions, with holidays apart', () => {
    expect(
      sessionStatus(session({ status: 'cancelled', cancel_reason: 'holiday' }), counts())?.key,
    ).toBe('calendar.cancelledHoliday');
    expect(
      sessionStatus(session({ status: 'cancelled', cancel_reason: 'manual' }), counts())?.tone,
    ).toBe('danger');
  });

  it('says one missing student in the singular', () => {
    const hint = (count: number) =>
      sessionStatus(session(), counts({ missing: { role: 'leader', count } }))?.hint;
    expect(hint(1)).toBe('session.missingHint.leader.one');
    expect(hint(2)).toBe('session.missingHint.leader.other');
  });

  it('shows the missing role, or balanced', () => {
    const missing = counts({ missing: { role: 'leader', count: 2 } });
    expect(sessionStatus(session(), missing)).toMatchObject({
      key: 'dashboard.missingLeader',
      params: { n: 2 },
    });
    expect(
      sessionStatus(session(), { ...missing, missing: { role: 'follower', count: 1 } })?.key,
    ).toBe('dashboard.missingFollower');
    expect(sessionStatus(session(), missing, true)?.key).toBe('dashboard.missingLeaderToday');
    expect(
      sessionStatus(session(), { ...missing, missing: { role: 'follower', count: 1 } }, true)?.key,
    ).toBe('dashboard.missingFollowerToday');
    expect(sessionStatus(session(), counts())?.key).toBe('dashboard.balanced');
  });

  it('says how many have no role instead of calling it balanced', () => {
    const all = (enrolled: RoleTally, missing: SessionCounts['missing']) =>
      sessionStatus(session(), counts({ enrolled, coming: enrolled, missing }));
    const of = (total: number, missing: SessionCounts['missing'] = null) =>
      all({ leader: 4, follower: 4, both: 0, total }, missing);
    expect(of(9)).toMatchObject({ key: 'dashboard.withoutRole.one', params: { n: 1 } });
    expect(of(10)).toMatchObject({ key: 'dashboard.withoutRole.other', tone: 'warning' });
    // Those without one who are not coming can't make up for anybody.
    const enrolled = { leader: 0, follower: 2, both: 0, total: 4 };
    const missing = { role: 'leader' as const, count: 2 };
    const short = (coming: typeof enrolled) =>
      sessionStatus(session(), counts({ enrolled, missing, coming }))?.key;
    expect(short({ ...enrolled, total: 2 })).toBe('dashboard.missingLeader');
    expect(short(enrolled)).toBe('dashboard.withoutRole.other');
    // One more can't make up for three missing leaders.
    expect(of(9, { role: 'leader', count: 3 })?.key).toBe('dashboard.missingLeader');
  });

  it('shows nothing without partner roles or students', () => {
    const none = { leader: 0, follower: 0, both: 0, total: 0 };
    const solo = session({
      class: classSummary({ discipline: { id: 2, name: 'Tango', partnered: false, colour: null } }),
    });
    expect(sessionStatus(solo, counts())).toBeNull();
    expect(sessionStatus(session(), counts({ enrolled: none, coming: none }))).toBeNull();
  });
});

describe('comingText', () => {
  it('counts everyone who is coming, and says how many are from open spots', () => {
    expect(comingText({ enrolled: 10, coming: 7, claimed: 0, visitors: 0 })).toEqual({
      key: 'dashboard.coming.other',
      came: 'teacher.came.other',
      params: { total: 7, enrolled: 10, spots: 0, visitors: 0 },
      beyond: false,
    });
    expect(
      comingText({
        enrolled: { total: 10 },
        coming: { total: 8 },
        claimed: { total: 1 },
        visitors: 0,
      }),
    ).toEqual({
      key: 'dashboard.comingWithSpots.other',
      came: 'teacher.came.other',
      params: { total: 8, enrolled: 10, spots: 1, visitors: 0 },
      beyond: false,
    });
  });

  it('is full, not beyond, when an open spot fills the last place', () => {
    const full = comingText({ enrolled: 12, coming: 12, claimed: 1, visitors: 0 });
    expect(full.key).toBe('dashboard.comingWithSpots.other');
    expect(full.beyond).toBe(false);
  });

  it('gives the total alone when more are coming than are enrolled', () => {
    expect(comingText({ enrolled: 13, coming: 16, claimed: 3, visitors: 0 })).toEqual({
      key: 'dashboard.comingBeyondSpots.other',
      came: 'teacher.came.other',
      params: { total: 16, enrolled: 13, spots: 3, visitors: 0 },
      beyond: true,
    });
  });
});

describe('comingText with visitors', () => {
  const key = (enrolled: number, coming: number, claimed: number, visitors: number) =>
    comingText({ enrolled, coming, claimed, visitors }).key;

  it('says how many are visiting, apart from those of the class', () => {
    expect(key(10, 9, 0, 1)).toBe('dashboard.comingWithVisitors.other');
    expect(key(10, 2, 0, 1)).toBe('dashboard.comingWithVisitors.one');
    expect(key(10, 9, 1, 1)).toBe('dashboard.comingWithBoth.other');
    expect(key(10, 13, 2, 1)).toBe('dashboard.comingBeyondBoth.other');
  });

  it('never counts them against the enrolled: ten of ten and a visitor is not eleven', () => {
    const full = comingText({ enrolled: 10, coming: 11, claimed: 0, visitors: 1 });
    expect(full).toEqual({
      key: 'dashboard.comingWithVisitors.other',
      came: 'teacher.cameWithVisitors.other',
      params: { total: 10, enrolled: 10, spots: 0, visitors: 1 },
      beyond: false,
    });
    expect(key(0, 1, 0, 1)).toBe('dashboard.comingWithVisitors.other');
  });
});

describe('hasStarted', () => {
  it('is true from the start of a date that goes ahead', () => {
    const s = { status: 'scheduled', starts_at: '2026-12-21T18:00:00Z' };
    const at = Date.parse(s.starts_at);
    expect(hasStarted(s, at)).toBe(true);
    expect(hasStarted(s, at - 1)).toBe(false);
    expect(hasStarted({ ...s, status: 'cancelled' }, at)).toBe(false);
  });
});

describe('isFinished', () => {
  it('is for the classes that went ahead and are over', () => {
    const ends_at = '2026-12-18T20:00:00Z';
    const at = (time: string, status = 'scheduled') =>
      isFinished({ status, ends_at }, Date.parse(time));
    expect(at('2026-12-18T19:59:00Z')).toBe(false);
    expect(at('2026-12-18T20:00:00Z')).toBe(true);
    expect(at('2026-12-19T20:00:00Z', 'cancelled')).toBe(false);
  });
});

describe('hasEnded', () => {
  it('counts a cancelled class too', () => {
    const at = (iso: string) => hasEnded({ ends_at: '2027-01-10T20:00:00Z' }, Date.parse(iso));
    expect(at('2027-01-10T19:59:00Z')).toBe(false);
    expect(at('2027-01-10T20:00:00Z')).toBe(true);
  });
});
