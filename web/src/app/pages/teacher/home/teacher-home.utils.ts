import { TeacherSession } from '../../../core/school.model';

/** A teacher's classes around today, as their home page shows them. */
export interface TeacherDays {
  today: TeacherSession[];
  /** The next days, soonest first. */
  upcoming: TeacherSession[];
  /** The past days' classes that went ahead, latest first: who didn't come can still be marked. */
  recent: TeacherSession[];
}

/**
 * Sorts the dates around today. Only the teacher's own classes, unless they
 * have none at all (someone who stands in, seeing the whole calendar).
 */
export function teacherDays(sessions: TeacherSession[], today: string): TeacherDays {
  const own = sessions.filter((s) => s.mine);
  const shown = own.length ? own : sessions;
  return {
    today: shown.filter((s) => s.date === today),
    upcoming: shown.filter((s) => s.date > today),
    recent: shown.filter((s) => s.date < today && s.status === 'scheduled').reverse(),
  };
}
