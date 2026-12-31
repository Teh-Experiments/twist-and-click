import {
  SessionDetail,
  Teacher,
  TeacherSession,
  TeacherSessionDetail,
} from '../app/core/school.model';
import { User } from '../app/core/session.model';
import { calendarSession, covering, inHours, rosterStudent, sessionDetail } from './fixtures';

/** Example teacher data for tests. */

export const teacherUser: User = {
  id: 3,
  name: 'Lucía Paz',
  email: 'lucia@example.com',
  role: 'teacher',
  locale: null,
  is_new: false,
  two_factor: false,
  two_factor_allowed: false,
  two_factor_required: false,
};

export function teacher(over: Partial<Teacher> = {}): Teacher {
  return {
    id: 40,
    name: 'Lucía Paz',
    email: 'lucia@example.com',
    phone: null,
    locale: null,
    active: true,
    teacher_scope: 'assigned',
    invitation_pending: false,
    never_invited: false,
    classes: [
      { id: 10, weekday: 2, starts_at: '19:00', name: 'Lindy Hop · Beginners', active: true },
    ],
    covers: [],
    two_factor: false,
    ...over,
  };
}

export function teacherSession(over: Partial<TeacherSession> = {}): TeacherSession {
  return { ...calendarSession(), mine: true, ...over };
}

/** A date that started an hour ago, with one student who gave notice and one marked as not come. */
export function teacherSessionDetail(
  over: Partial<TeacherSessionDetail> = {},
): TeacherSessionDetail {
  const base: Omit<SessionDetail, 'open_spots'> & { open_spots?: unknown } = sessionDetail({
    starts_at: inHours(-1),
    ends_at: inHours(0),
    students: [
      rosterStudent({ email: undefined }),
      rosterStudent({
        user_id: 31,
        name: 'Clara Vega',
        role: 'follower',
        email: undefined,
        absence: { id: 71, late: true, by_manager: true, no_show: true },
      }),
      rosterStudent({
        user_id: 34,
        name: 'Sara León',
        role: 'follower',
        email: undefined,
        absence: { id: 70, late: false },
      }),
    ],
    covering: [covering()],
  });
  delete base.open_spots;
  return { ...base, mine: true, previous_id: 99, next_id: null, my_absence: null, ...over };
}
