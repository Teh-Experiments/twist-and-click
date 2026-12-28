/** Teacher accounts, and the calendar as a teacher sees it. */
import type { Recap } from './recap.model';
import type {
  CalendarSession,
  CoveringStudent,
  RosterStudent,
  SessionCounts,
  SessionVisitor,
  TeacherAbsence,
} from './sessions.model';

/** What a teacher sees of the calendar: every class, or only their own. */
export type TeacherScope = 'all' | 'assigned';

/** A teacher account, in School > Teachers. */
export interface Teacher {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  locale: string | null;
  active: boolean;
  teacher_scope: TeacherScope;
  invitation_pending: boolean;
  /** No invitation has reached them, so they cannot log in yet. */
  never_invited: boolean;
  /** Logs in with a code from an app too; a manager can turn it off for them. */
  two_factor?: boolean;
  /** The weekly classes they teach, by weekday and time. */
  classes: { id: number; weekday: number; starts_at: string; name: string; active: boolean }[];
  /** The days to come they take over a class from its usual teachers. */
  covers: string[];
}

export interface TeacherInput {
  name: string;
  email: string;
  phone: string | null;
  teacher_scope: TeacherScope;
  /** On creation: take over the classes that only had this old name. */
  from_name?: string | null;
}

/** Teachers, and the names typed on classes before there were accounts, with how many classes have each. */
export interface TeacherList {
  data: Teacher[];
  old_names: { name: string; classes: number }[];
}

/** A date on a teacher's calendar. */
export interface TeacherSession extends CalendarSession {
  /** They teach it that day, as opposed to only seeing it. */
  mine: boolean;
  /** They said they can't teach it. */
  away?: boolean;
}

/** One date with who is coming, as a teacher sees it: names and roles, no contact details. */
export interface TeacherSessionDetail extends Omit<TeacherSession, 'counts'> {
  term: { id: number; name: string };
  deadline: string;
  notice_hours: number;
  counts: SessionCounts;
  students: RosterStudent[];
  covering: CoveringStudent[];
  visitors: SessionVisitor[];
  room_capacity: number | null;
  /** On a pause that day (an injury, a trip): not expected. */
  paused?: { user_id: number; name: string }[];
  previous_id: number | null;
  next_id: number | null;
  /** Its recap, a video or notes, if it has one. */
  recap?: Recap | null;
  /** It has started: its notes can be written. */
  can_add_note?: boolean;
  /** Their own word that they can't teach it. */
  my_absence?: TeacherAbsence | null;
}
