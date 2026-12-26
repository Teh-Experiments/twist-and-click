import { teacherSession } from '../../../../testing/teacher.fixtures';
import { teacherDays } from './teacher-home.utils';

describe('teacher home utils', () => {
  const past = teacherSession({ id: 1, date: '2026-12-20' });
  const cancelled = teacherSession({ id: 2, date: '2026-12-19', status: 'cancelled' });
  const today = teacherSession({ id: 3, date: '2026-12-21' });
  const later = teacherSession({ id: 4, date: '2026-12-23' });
  const other = teacherSession({ id: 5, date: '2026-12-21', mine: false });

  it("sorts the teacher's own classes around today, the latest past one first", () => {
    const days = teacherDays([cancelled, past, today, other, later], '2026-12-21');
    expect(days.today.map((s) => s.id)).toEqual([3]);
    expect(days.upcoming.map((s) => s.id)).toEqual([4]);
    expect(days.recent.map((s) => s.id)).toEqual([1]);
  });

  it('shows every class to someone who has none of their own', () => {
    expect(teacherDays([other], '2026-12-21').today.map((s) => s.id)).toEqual([5]);
  });
});
