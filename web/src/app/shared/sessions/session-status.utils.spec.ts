import { classSummary, counts, session } from '../../../testing/fixtures';
import { comingText, hasStarted, sessionStatus } from './session-status.utils';

describe('sessionStatus', () => {
  it('shows cancelled sessions, with holidays apart', () => {
    expect(sessionStatus(session({ status: 'cancelled', cancel_reason: 'holiday' }))?.key).toBe(
      'calendar.cancelledHoliday',
    );
    expect(sessionStatus(session({ status: 'cancelled', cancel_reason: 'manual' }))?.tone).toBe(
      'danger',
    );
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
    expect(sessionStatus(session(), { enrolled: 4, missing: null })?.key).toBe(
      'dashboard.balanced',
    );
  });

  it('shows nothing without counts, partner roles or students', () => {
    expect(sessionStatus(session())).toBeNull();
    const solo = session({
      class: classSummary({ discipline: { id: 2, name: 'Tango', partnered: false } }),
    });
    expect(sessionStatus(solo, counts())).toBeNull();
    expect(sessionStatus(session(), { enrolled: 0, missing: null })).toBeNull();
  });
});

describe('comingText', () => {
  it('counts everyone who is coming, and says how many are from open spots', () => {
    expect(comingText({ enrolled: 10, coming: 7, claimed: 0 })).toEqual({
      key: 'dashboard.coming.other',
      params: { total: 7, enrolled: 10, spots: 0 },
      beyond: false,
    });
    expect(
      comingText({ enrolled: { total: 10 }, coming: { total: 8 }, claimed: { total: 1 } }),
    ).toEqual({
      key: 'dashboard.comingWithSpots.other',
      params: { total: 8, enrolled: 10, spots: 1 },
      beyond: false,
    });
  });

  it('is full, not beyond, when an open spot fills the last place', () => {
    const full = comingText({ enrolled: 12, coming: 12, claimed: 1 });
    expect(full.key).toBe('dashboard.comingWithSpots.other');
    expect(full.beyond).toBe(false);
  });

  it('gives the total alone when more are coming than are enrolled', () => {
    expect(comingText({ enrolled: 13, coming: 16, claimed: 3 })).toEqual({
      key: 'dashboard.comingBeyond.other',
      params: { total: 16, enrolled: 13, spots: 3 },
      beyond: true,
    });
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
