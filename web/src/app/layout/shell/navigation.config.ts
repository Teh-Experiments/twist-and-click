/** The menus of the logged-in layout, by role. */

export interface NavItem {
  path: string;
  icon: string;
  label: string;
  /** Only highlight on this exact address, not on the pages under it. */
  exact?: boolean;
  /** Translation key of a shorter name for the phone's bottom bar. */
  short?: string;
  /** Shows the number of open spots the student can take. */
  spotsBadge?: boolean;
  /** Shows a dot when an event was published since the reader last looked. */
  eventsBadge?: boolean;
  /** Only where there are class recaps, videos or notes (RecapsService.enabled); shows a dot when one was added since the student last looked. */
  recaps?: boolean;
  /** Only for schools with the bulletin board; shows a dot while someone waits for the student's answer. */
  board?: boolean;
  /**
   * Pages outside the menu that belong here when opened directly, such as a
   * class from the calendar. Reached from another section, they keep that one.
   */
  also?: string[];
}

export interface NavGroup {
  /** Translation key of the group heading, if it has one. */
  label?: string;
  items: NavItem[];
}

const TODAY: NavItem = {
  path: '/manager',
  icon: 'iconoirViewGrid',
  label: 'nav.dashboard',
  exact: true,
};
const CALENDAR: NavItem = {
  path: '/manager/calendar',
  icon: 'iconoirCalendar',
  label: 'nav.calendar',
  also: ['/manager/sessions'],
};
const STUDENTS: NavItem = {
  path: '/manager/students',
  icon: 'iconoirGroup',
  label: 'nav.students',
};

/** Daily work first, then term work, then setup that changes once a term. */
export const MANAGER_NAV: NavGroup[] = [
  { items: [TODAY, CALENDAR, STUDENTS] },
  {
    items: [
      {
        path: '/manager/enrolments',
        icon: 'iconoirTaskList',
        label: 'nav.enrolments',
      },
      { path: '/manager/events', icon: 'iconoirThreeStars', label: 'nav.events' },
      { path: '/manager/stats', icon: 'iconoirStatsReport', label: 'nav.stats' },
    ],
  },
  {
    label: 'nav.setupGroup',
    items: [
      { path: '/manager/setup', icon: 'iconoirCity', label: 'nav.setup' },
      { path: '/manager/settings', icon: 'iconoirSettings', label: 'nav.settings' },
    ],
  },
];

const STUDENT_HOME: NavItem = {
  path: '/student',
  icon: 'iconoirHomeSimpleDoor',
  label: 'nav.home',
  exact: true,
};
const STUDENT_CLASSES: NavItem = {
  path: '/student/classes',
  icon: 'iconoirMusicDoubleNote',
  label: 'nav.myClasses',
  short: 'nav.classesShort',
};
const STUDENT_SPOTS: NavItem = {
  path: '/student/spots',
  icon: 'iconoirFlash',
  label: 'nav.openSpots',
  short: 'nav.spotsShort',
  spotsBadge: true,
};
const STUDENT_EVENTS: NavItem = {
  path: '/student/events',
  icon: 'iconoirThreeStars',
  label: 'nav.events',
  eventsBadge: true,
};
const STUDENT_PROGRESS: NavItem = {
  path: '/student/progress',
  icon: 'iconoirActivity',
  label: 'nav.progress',
  short: 'nav.progressShort',
};
export const STUDENT_NAV: NavGroup[] = [
  {
    items: [
      STUDENT_HOME,
      STUDENT_CLASSES,
      STUDENT_SPOTS,
      STUDENT_EVENTS,
      STUDENT_PROGRESS,
      {
        path: '/student/board',
        icon: 'iconoirGroup',
        label: 'nav.board',
        board: true,
      },
      {
        path: '/student/recaps',
        icon: 'iconoirVideoCamera',
        label: 'nav.recaps',
        recaps: true,
      },
      {
        path: '/student/absences',
        icon: 'iconoirCalendarXmark',
        label: 'nav.myAbsences',
        short: 'nav.absencesShort',
      },
    ],
  },
];

/** A teacher's day and the class calendar; a class date opened from either keeps its place. */
const TEACHER_HOME: NavItem = {
  path: '/teacher',
  icon: 'iconoirHomeSimpleDoor',
  label: 'nav.home',
  exact: true,
  also: ['/teacher/sessions'],
};
export const TEACHER_NAV: NavGroup[] = [
  {
    items: [
      TEACHER_HOME,
      { path: '/teacher/calendar', icon: 'iconoirCalendar', label: 'nav.calendar' },
      {
        path: '/teacher/events',
        icon: 'iconoirThreeStars',
        label: 'nav.events',
        eventsBadge: true,
      },
    ],
  },
];

/**
 * The tabs of the bottom bar on phones. For managers and students a last
 * "More" tab opens the rest of the menu and My profile.
 */
export const STUDENT_TABS: NavItem[] = [
  STUDENT_HOME,
  STUDENT_CLASSES,
  STUDENT_SPOTS,
  STUDENT_PROGRESS,
];
export const MANAGER_TABS: NavItem[] = [TODAY, CALENDAR, STUDENTS];
export const TEACHER_TABS: NavItem[] = [
  ...TEACHER_NAV[0].items,
  { path: '/profile', icon: 'iconoirUserCircle', label: 'nav.profileShort' },
];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + '/');

/**
 * The menu item to highlight for an address, so the user always sees where
 * they are. A page that belongs to no item, such as one class, keeps the
 * section the user came from (`previous`), or its home item if opened
 * directly. Pages unrelated to the menu, such as the profile, highlight none.
 */
export function sectionFor(url: string, items: NavItem[], previous: string | null): string | null {
  const path = url.split(/[?#]/)[0];
  const own = items.find((i) => (i.exact ? path === i.path : under(path, i.path)));
  if (own) return own.path;
  const home = items.find((i) => i.also?.some((p) => under(path, p)));
  if (!home) return null;
  return previous && items.some((i) => i.path === previous) ? previous : home.path;
}
