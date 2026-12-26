import { classStatsDetail, sessionDetail } from '../../../../../testing/fixtures';
import { sessionOutcome } from './session-outcome.utils';

describe('sessionOutcome', () => {
  it("places a date among the term's dates, lowest attendance first", () => {
    const stats = classStatsDetail();
    // The 1st: 3 of 4 came; the 8th: 3 of 4; add a full date and an empty one.
    stats.sessions.push(
      { ...stats.sessions[1], id: 102, date: '2026-12-15', absences: 0 },
      { ...stats.sessions[1], id: 103, date: '2026-12-22', expected: 0, absences: 0 },
    );
    const full = sessionOutcome(sessionDetail({ id: 102 }), stats, 'en')!;
    expect(full.attendance).toBe(1);
    expect(full.position).toBe(3);
    expect(full.count).toBe(4);
    expect(full.points.map((p) => [p.value, !!p.marked])).toEqual([
      [0.75, false],
      [0.75, false],
      [1, true],
      [null, false],
    ]);
    const first = sessionOutcome(sessionDetail({ id: 100 }), stats, 'en')!;
    expect([first.position, first.offered, first.taken, first.empty]).toEqual([1, 2, 1, 1]);
    expect(first.average).toBe(0.75);
    const empty = sessionOutcome(sessionDetail({ id: 103 }), stats, 'en')!;
    expect([empty.attendance, empty.position]).toEqual([null, 1]);
    expect(sessionOutcome(sessionDetail({ id: 999 }), stats, 'en')).toBeNull();
  });
});
