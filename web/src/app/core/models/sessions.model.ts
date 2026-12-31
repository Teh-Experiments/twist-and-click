/** Class dates with who is coming, open spots and the roster. */
import type { TermChangeLeft } from './term-change.model';
import type { Recap } from './recap.model';
import type { ClassSession } from './school-setup.model';
import type { ClassSummary, DanceRole } from './enrolments.model';
import type { WaitlistPlace } from './waitlist.model';
import type { AbsenceNotice } from './absences.model';

export interface RoleTally {
  leader: number;
  follower: number;
  both: number;
  total: number;
}

/** Who is expected at a session, and which role is short for it to be balanced. */
export interface SessionCounts {
  enrolled: RoleTally;
  absent: RoleTally & { late: number };
  /** Students from other classes covering open spots; included in coming. */
  claimed: { leader: number; follower: number; total: number };
  /** People without an account who come to this date only; included in coming. */
  visitors: number;
  coming: RoleTally;
  missing: { role: 'leader' | 'follower'; count: number } | null;
}

export interface OpenSpotCount {
  role: 'leader' | 'follower';
  count: number;
}

export interface DashboardSession extends ClassSession {
  deadline: string;
  counts: SessionCounts;
  /** Spots students can take right now. */
  open_spots: OpenSpotCount | null;
  /** Students from other classes who took an open spot. */
  covering: CoveringStudent[];
}

/** Things outside the sessions that need the manager, for "Needs attention". */
export interface DashboardAttention {
  pending_invitations: number;
  /** Students who agreed to be partners and wait for a manager. */
  partner_requests: number;
  mail_configured: boolean;
  /** Dates whose teacher can't come, still to sort out. */
  teachers_away: TeacherAwayDate[];
  /** Classes with a free place and someone waiting for it. */
  waitlist: WaitlistPlace[];
  /** The term is ending: what is left of the change to the next one. */
  term_change: TermChangeLeft | null;
}

/** A date to come whose teacher can't teach it. */
export interface TeacherAwayDate {
  session_id: number;
  date: string;
  start: string;
  class: string;
  teacher: string;
}

/** A teacher who said they can't teach a date. */
export interface TeacherAbsence {
  id: number;
  user_id: number;
  name: string;
  note: string | null;
  /** The school marked it as sorted out. */
  handled: boolean;
  /** Someone else teaches that date instead. */
  replaced: boolean;
}

/** A teacher who could teach one date. */
export interface TeacherChoice {
  id: number;
  name: string;
  /** Another class they teach at that hour. */
  busy: string | null;
  /** They said they can't teach this date. */
  away: boolean;
}

/** What changing the teachers of a date did about emails; null when none were asked for. */
export interface TeacherEmails {
  teachers: number;
  mail_configured: boolean;
}

/**
 * The school's first steps for "Getting started", true once done.
 * example_removed is null when the example school was never loaded.
 */
export interface DashboardSetup {
  disciplines: boolean;
  rooms: boolean;
  term: boolean;
  classes: boolean;
  email: boolean;
  contact: boolean;
  scheduled_task: boolean;
  students: boolean;
  invitations: boolean;
  example_removed: boolean | null;
}

/** A session on the calendar, with how many are coming. */
export interface CalendarSession extends ClassSession {
  counts: {
    enrolled: number;
    coming: number;
    /** Of those coming, the ones covering an open spot. */
    claimed: number;
    /** And those who come to this date only. */
    visitors: number;
    missing: { role: 'leader' | 'follower'; count: number } | null;
  };
  has_recap?: boolean;
  /** Not only notes. */
  has_video?: boolean;
  /** The class has ended and its recap video can still be added or replaced. */
  can_add_recap: boolean;
}

export interface CoveringStudent {
  id: number;
  user_id: number;
  name: string;
  role: 'leader' | 'follower';
  claimed_at: string;
  /** A manager put them there, instead of them taking an open spot. */
  by_school: boolean;
  /** Their highest level in this discipline this term. */
  level: string | null;
  /** True when that level is above the class's level. */
  higher_level: boolean;
}

/** A session with an open spot the student can take. */
export interface AvailableSpot extends ClassSession {
  open: OpenSpotCount;
}

/** A class where the student could cover a spot, and whether they get an email when one opens. */
export interface SpotAlertChoice {
  class: ClassSummary;
  enabled: boolean;
}

/** What cancelling or moving a date did about emails; null when none were sent. */
export interface CancellationEmails {
  sent: number;
  /** Emails to the class's teachers with an account. */
  teachers?: number;
  mail_configured: boolean;
}

export interface MySpot {
  id: number;
  role: 'leader' | 'follower';
  claimed_at: string;
  /** The school put them there, instead of them taking the spot. */
  by_school: boolean;
  session: ClassSession;
}

/** A student who could fill the role a date is short of, as a manager sees them. */
export interface CoverStudent {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  /** The highest they dance, or danced, in the class's style; null when they never have. */
  level: string | null;
  roles: ('leader' | 'follower')[];
  /** "good" suits the class, "other" doesn't quite, "unavailable" can't be there. */
  fit: 'good' | 'other' | 'unavailable';
  /** Why they are not "good". */
  reasons: ('new_style' | 'not_now' | 'lower_level' | 'other_role' | 'busy' | 'paused')[];
}

export interface CoverOptions {
  missing: OpenSpotCount | null;
  /** The best first. */
  students: CoverStudent[];
}

export interface RosterStudent {
  user_id: number;
  name: string;
  /** Not given to teachers. */
  email?: string;
  role: DanceRole | null;
  /** Who they dance with in this class, and whether that person is coming. */
  partner: { user_id: number; name: string; coming: boolean } | null;
  absence: AbsenceNotice | null;
}

/** Someone without an account who comes to one date only. */
export interface SessionVisitor {
  id: number;
  name: string;
  /** Null in classes without partner roles. */
  role: DanceRole | null;
  note: string | null;
  /** Added by whoever is looking: a teacher can take back only those. */
  mine: boolean;
  /** What they pay; null = the class's price for a single class. Only managers get it. */
  price?: number | null;
}

export interface VisitorInput {
  /** They said yes to a visitor with the name of a student of the class. */
  confirm?: boolean;
  name: string;
  role?: DanceRole | null;
  note: string | null;
  /** Only from managers; empty = the class's price for a single class. */
  price?: number | null;
}

/** What the roster of a date needs, for a manager's page or a teacher's. */
export type RosterSession = Pick<
  SessionDetail,
  | 'date'
  | 'status'
  | 'class'
  | 'term'
  | 'counts'
  | 'students'
  | 'covering'
  | 'visitors'
  | 'limit'
  | 'paused'
> &
  // Only managers see prices.
  Partial<Pick<SessionDetail, 'visit_price'>>;

export interface SessionDetail extends DashboardSession {
  term: { id: number; name: string };
  notice_hours: number;
  students: RosterStudent[];
  visitors: SessionVisitor[];
  /** What coming to this class once costs; null = no price for it. Only managers get it. */
  visit_price: number | null;
  /** How many the class takes, or null for any number; visitors can take the date over it. */
  limit: number | null;
  /** On a pause that day (an injury, a trip): not expected, their spot is free. */
  paused: { user_id: number; name: string }[];
  /** The dates before and after of the same weekly class, if any. */
  previous_id: number | null;
  next_id: number | null;
  /** Its recap, a video or notes, if it has one. */
  recap: Recap | null;
  can_add_recap: boolean;
  /** It has started: its notes can be written. */
  can_add_note: boolean;
  /** Its teachers who said they can't teach it. */
  teachers_away: TeacherAbsence[];
}
