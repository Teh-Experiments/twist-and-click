import {
  DashboardAttention,
  SchoolSettings,
  Absence,
  AvailableRecovery,
  AvailableSpot,
  CalendarSession,
  ClassSession,
  ClassLimit,
  ClassStatsDetail,
  ClassSummary,
  ClassWithCounts,
  CoveringStudent,
  DanceClass,
  DashboardSession,
  Discipline,
  Enrolment,
  Holiday,
  RecoverySummary,
  RecoveryUse,
  Room,
  RosterStudent,
  SessionCounts,
  SessionDetail,
  SessionVisitor,
  Student,
  StudentSession,
  StudentStats,
  OutboxList,
  Backup,
  Health,
  SystemInfo,
  Term,
  TermStats,
  IncomeStats,
  TopStudents,
  TermPrices,
  AbsenceList,
  StudentList,
} from '../app/core/school.model';
import { School, User } from '../app/core/session.model';
import { TermWrapUp } from '../app/core/models/engagement.model';

/** Example data for tests. Each builder takes the fields a test cares about. */

export const manager: User = {
  id: 1,
  name: 'Ana Gil',
  email: 'ana@example.com',
  role: 'manager',
  locale: 'es',
  two_factor_allowed: true,
  is_new: false,
  two_factor: false,
  two_factor_required: false,
};
export const studentUser: User = {
  id: 2,
  name: 'Luis Mora',
  email: 'luis@example.com',
  role: 'student',
  locale: null,
  is_new: false,
  two_factor: false,
  two_factor_allowed: false,
  two_factor_required: false,
};

/** An ISO time `hours` from now. */
export const inHours = (hours: number) => new Date(Date.now() + hours * 3600_000).toISOString();

export function classSummary(over: Partial<ClassSummary> = {}): ClassSummary {
  return {
    id: 10,
    weekday: 2,
    starts_at: '19:00',
    duration_minutes: 60,
    teacher_name: 'Marta',
    active: true,
    open_spots_blocked: false,
    discipline: { id: 1, name: 'Lindy Hop', partnered: true, colour: null },
    level: { id: 3, name: 'Beginners', position: 1 },
    room: { id: 4, name: 'Big room' },
    teachers: [],
    ...over,
  };
}

export function session(over: Partial<ClassSession> = {}): ClassSession {
  return {
    id: 100,
    term_id: 7,
    date: '2026-12-22',
    start: '19:00',
    end: '20:00',
    starts_at: inHours(24),
    ends_at: inHours(25),
    status: 'scheduled',
    cancel_reason: null,
    holiday: null,
    open_spots_blocked: false,
    class: classSummary(),
    usual: null,
    ...over,
  };
}

export function counts(over: Partial<SessionCounts> = {}): SessionCounts {
  return {
    enrolled: { leader: 5, follower: 5, both: 0, total: 10 },
    absent: { leader: 0, follower: 0, both: 0, total: 0, late: 0 },
    claimed: { leader: 0, follower: 0, total: 0 },
    visitors: 0,
    coming: { leader: 5, follower: 5, both: 0, total: 10 },
    missing: null,
    ...over,
  };
}

export function dashboardSession(over: Partial<DashboardSession> = {}): DashboardSession {
  return {
    ...session(),
    deadline: inHours(20),
    counts: counts(),
    open_spots: null,
    covering: [],
    ...over,
  };
}

export function calendarSession(over: Partial<CalendarSession> = {}): CalendarSession {
  return {
    ...session(),
    counts: { enrolled: 10, coming: 9, claimed: 0, visitors: 0, missing: null },
    can_add_recap: false,
    ...over,
  };
}

export function studentSession(over: Partial<StudentSession> = {}): StudentSession {
  return {
    ...session(),
    my_role: 'leader',
    deadline: inHours(72),
    can_report: true,
    can_withdraw: false,
    absence: null,
    my_spot: null,
    limit_reached: false,
    recovery_owed: false,
    paused: false,
    partner: null,
    ...over,
  };
}

export function covering(over: Partial<CoveringStudent> = {}): CoveringStudent {
  return {
    id: 50,
    user_id: 20,
    name: 'Eva Ruiz',
    role: 'leader',
    claimed_at: inHours(-2),
    level: 'Intermediate',
    higher_level: true,
    by_school: false,
    ...over,
  };
}

export function visitor(over: Partial<SessionVisitor> = {}): SessionVisitor {
  return {
    id: 80,
    name: 'Inês Duarte',
    role: 'leader',
    note: null,
    mine: false,
    price: null,
    ...over,
  };
}

export function rosterStudent(over: Partial<RosterStudent> = {}): RosterStudent {
  return {
    user_id: 30,
    name: 'Pablo Díaz',
    email: 'pablo@example.com',
    role: 'leader',
    absence: null,
    partner: null,
    ...over,
  };
}

export function sessionDetail(over: Partial<SessionDetail> = {}): SessionDetail {
  return {
    ...dashboardSession(),
    term: { id: 7, name: 'Autumn' },
    notice_hours: 4,
    students: [
      rosterStudent(),
      rosterStudent({ user_id: 31, name: 'Clara Vega', role: 'follower' }),
      rosterStudent({ user_id: 32, name: 'Iván Sanz', role: 'both' }),
      rosterStudent({ user_id: 33, name: 'Noa Prieto', role: null }),
      rosterStudent({
        user_id: 34,
        name: 'Sara León',
        role: 'follower',
        absence: { id: 70, late: true },
      }),
    ],
    covering: [covering()],
    visitors: [],
    visit_price: 12,
    limit: null,
    paused: [],
    previous_id: null,
    next_id: null,
    recap: null,
    can_add_recap: false,
    can_add_note: false,
    teachers_away: [],
    ...over,
  };
}

export function availableSpot(over: Partial<AvailableSpot> = {}): AvailableSpot {
  return { ...session({ id: 101 }), open: { role: 'follower', count: 2 }, ...over };
}

export function absence(over: Partial<Absence> = {}): Absence {
  return {
    id: 60,
    late: false,
    user_id: 2,
    session: session({ date: '2026-12-15' }),
    deadline: inHours(20),
    can_withdraw: false,
    ...over,
  };
}

export function recoveryUse(over: Partial<RecoveryUse> = {}): RecoveryUse {
  return { id: 70, used_on: '2026-12-10', note: null, ...over };
}

export function availableRecovery(over: Partial<AvailableRecovery> = {}): AvailableRecovery {
  return {
    absence_id: 60,
    date: '2026-12-15',
    class: 'Lindy Hop Beginners',
    expires_on: null,
    expires_soon: false,
    ...over,
  };
}

export function recoverySummary(over: Partial<RecoverySummary> = {}): RecoverySummary {
  return {
    recoveries: 2,
    recoveries_earned: 3,
    recoveries_used: 1,
    recoveries_expired: 0,
    recovery_days: null,
    available_recoveries: [availableRecovery({ absence_id: 61 }), availableRecovery()],
    cancelled_recoveries: [],
    recovery_uses: [recoveryUse()],
    ...over,
  };
}

export function term(over: Partial<Term> = {}): Term {
  return {
    id: 7,
    name: 'Autumn',
    starts_on: '2026-09-01',
    ends_on: '2026-12-31',
    period: 'quarterly',
    sessions_count: 12,
    prices: [],
    price_unit: 'term',
    bundles: [],
    ...over,
  };
}

export function holiday(over: Partial<Holiday> = {}): Holiday {
  return { id: 8, name: 'Christmas', starts_on: '2026-12-24', ends_on: '2026-12-26', ...over };
}

export function room(over: Partial<Room> = {}): Room {
  return { id: 4, name: 'Big room', capacity: 30, active: true, ...over };
}

export function discipline(over: Partial<Discipline> = {}): Discipline {
  return {
    id: 1,
    name: 'Lindy Hop',
    partnered: true,
    active: true,
    levels: [
      { id: 3, discipline_id: 1, name: 'Beginners', position: 1 },
      { id: 5, discipline_id: 1, name: 'Intermediate', position: 2 },
    ],
    colour: null,
    ...over,
  };
}

export function danceClass(over: Partial<DanceClass> = {}): DanceClass {
  return {
    id: 10,
    discipline_id: 1,
    level_id: 3,
    room_id: 4,
    weekday: 2,
    starts_at: '19:00',
    duration_minutes: 60,
    teacher_name: 'Marta',
    open_spots_blocked: false,
    active: true,
    discipline: { id: 1, name: 'Lindy Hop', partnered: true, active: true, colour: null },
    level: { id: 3, discipline_id: 1, name: 'Beginners', position: 1 },
    room: room(),
    teachers: [],
    starts_on: null,
    schedule_change: null,
    ...over,
  };
}

export function classWithCounts(over: Partial<ClassWithCounts> = {}): ClassWithCounts {
  return {
    ...classSummary(),
    counts: { leader: 4, follower: 6, both: 0, total: 10 },
    capacity: null,
    couples: 0,
    waiting: 0,
    expected: 0,
    ...over,
  };
}

/** The answer of the students list: the people, and the terms it counts them in. */
export function studentList(data: Student[] = [], over: Partial<StudentList> = {}): StudentList {
  return { data, current_term: null, term: null, previous_term: null, ...over };
}

export function student(over: Partial<Student> = {}): Student {
  return {
    id: 20,
    name: 'Eva Ruiz',
    email: 'eva@example.com',
    phone: null,
    locale: null,
    active: true,
    invitation_pending: false,
    never_invited: false,
    invited_at: null,
    enrolments_count: 1,
    two_factor: false,
    reached_out_at: null,
    ...over,
  };
}

export function enrolment(over: Partial<Enrolment> = {}): Enrolment {
  return {
    id: 40,
    user_id: 20,
    dance_class_id: 10,
    term_id: 7,
    role: 'leader',
    starts_on: null,
    ends_on: null,
    student: { id: 20, name: 'Eva Ruiz', email: 'eva@example.com', active: true },
    term: { id: 7, name: 'Autumn', starts_on: '2026-09-01', ends_on: '2026-12-31' },
    class: classSummary(),
    price_unit: null,
    partner: null,
    ...over,
  };
}

export function systemInfo(over: Partial<SystemInfo> = {}): SystemInfo {
  return {
    version: '1.0.0',
    updates: { available: true, enabled: true, newer: null },
    source: { url: null, own: null },
    php: '8.4.1',
    database: { driver: 'sqlite', version: '3.45', pending_migrations: [] },
    mail: {
      mailer: 'smtp',
      configured: true,
      from: 'school@example.com',
      source: 'app',
      account: {
        mail_host: 'smtp.example.com',
        mail_port: 587,
        mail_username: 'school',
        mail_from_address: 'school@example.com',
        mail_from_name: 'School',
        mail_hourly_limit: 100,
        has_password: true,
        mail_daily_limit: null,
      },
    },
    demo_data: true,
    demo_own_students: 0,
    https: { enabled: false, available: true, secure: true },
    cron: { last_run: null },
    ...over,
  };
}

export function backup(over: Partial<Backup> = {}): Backup {
  return {
    name: 'backup-20261220-100000-update.jsonl.gz',
    size: 2.5 * 1024 * 1024,
    reason: 'update',
    created_at: '2026-12-20T10:00:00Z',
    ...over,
  };
}

export function health(over: Partial<Health> = {}): Health {
  return {
    checked_at: '2026-12-20T10:00:00Z',
    checks: [
      { key: 'https', state: 'ok', detail: null },
      { key: 'env_private', state: 'unknown', detail: { url: 'https://school.test/api/.env' } },
      { key: 'cron', state: 'ok', detail: { last_run: '2026-12-20T09:59:00Z' } },
      { key: 'mail', state: 'warn', detail: { tested_at: null } },
      { key: 'disk', state: 'ok', detail: { free: 12 * 1024 ** 3 } },
      { key: 'writable', state: 'fail', detail: { folders: ['api/storage/logs'] } },
      { key: 'php', state: 'ok', detail: { version: '8.4.2', support_ends: '2028-12-31' } },
    ],
    ...over,
  };
}

export function outboxList(over: Partial<OutboxList> = {}): OutboxList {
  return {
    counts: { waiting: 1, failed: 1, expired: 0, sent_today: 3 },
    hourly_limit: 100,
    daily_limit: null,
    room: 97,
    paused_until: null,
    messages: [
      {
        id: 3,
        kind: 'cancellation',
        subject: 'Clase cancelada',
        to: { name: 'Ana Gil', email: 'ana@example.com' },
        status: 'failed',
        attempts: 5,
        error: 'Authentication failed',
        created_at: '2026-12-20T09:00:00Z',
        sent_at: null,
      },
      {
        id: 2,
        kind: 'invitation',
        subject: '',
        to: null,
        status: 'sent',
        attempts: 1,
        error: null,
        created_at: '2026-12-20T08:00:00Z',
        sent_at: '2026-12-20T08:01:00Z',
      },
    ],
    ...over,
  };
}

export function termStats(over: Partial<TermStats> = {}): TermStats {
  const tally = { sessions: 4, expected: 40, absences: 4, in_time: 3, late: 1, attendance: 0.9 };
  return {
    term: { id: 7, name: 'Autumn 2026' },
    sessions_held: 12,
    totals: { expected: 120, absences: 12, in_time: 9, late: 3, attendance: 0.9 },
    spots: { offered: 6, taken: 4 },
    classes: [
      {
        ...tally,
        class: classSummary(),
        enrolled: 10,
        claimed: 2,
        balance: { avg_leaders: 4.5, avg_followers: 5, unbalanced_sessions: 1 },
        spots_offered: 3,
      },
      {
        ...tally,
        attendance: null,
        class: classSummary({
          id: 11,
          discipline: { id: 2, name: 'Tango', partnered: false, colour: null },
        }),
        enrolled: 8,
        claimed: 0,
        balance: null,
        spots_offered: 0,
      },
    ],
    students: [
      {
        user_id: 20,
        name: 'Eva Ruiz',
        sessions: 10,
        absences: 3,
        in_time: 2,
        late: 1,
        spots_taken: 0,
        attendance: 0.7,
        deleted: false,
      },
    ],
    weeks: [
      { week: '2026-11-30', sessions: 3, expected: 30, absences: 3, attendance: 0.9, spots: 2 },
      { week: '2026-12-07', sessions: 3, expected: 30, absences: 6, attendance: 0.8, spots: 0 },
    ],
    enrolments: {
      terms: [
        { id: 6, name: 'Summer' },
        { id: 7, name: 'Autumn' },
      ],
      rows: [
        { class: classSummary(), counts: { '7': 10 }, roles: { leader: 5, follower: 4, both: 1 } },
        {
          class: classSummary({
            id: 11,
            discipline: { id: 2, name: 'Tango', partnered: false, colour: null },
          }),
          counts: { '6': 3, '7': 6 },
          roles: null,
        },
      ],
    },
    ...over,
  };
}

export function classStatsDetail(over: Partial<ClassStatsDetail> = {}): ClassStatsDetail {
  return {
    term: { id: 7, name: 'Autumn 2026' },
    class: classSummary(),
    partnered: true,
    enrolled: 4,
    sessions_planned: 12,
    sessions_cancelled: 1,
    totals: {
      sessions: 2,
      expected: 8,
      absences: 2,
      in_time: 1,
      late: 1,
      attendance: 0.75,
      spots_offered: 2,
      spots_taken: 1,
      unbalanced: 1,
    },
    sessions: [
      {
        id: 100,
        date: '2026-12-01',
        start: '19:00',
        expected: 4,
        coming: 4,
        absences: 1,
        in_time: 1,
        late: 0,
        leaders: 2,
        followers: 1,
        both: 1,
        spots_offered: 2,
        spots_taken: 1,
        visitors: 0,
        missing: { role: 'follower', count: 1 },
      },
      {
        id: 101,
        date: '2026-12-08',
        start: '19:00',
        expected: 4,
        coming: 3,
        absences: 1,
        in_time: 0,
        late: 1,
        leaders: 2,
        followers: 1,
        both: 0,
        spots_offered: 0,
        spots_taken: 0,
        visitors: 0,
        missing: null,
      },
    ],
    students: [
      {
        user_id: 20,
        name: 'Eva Ruiz',
        active: true,
        role: 'follower',
        joined_on: '2026-11-15',
        left_on: null,
        sessions: 2,
        absences: 2,
        in_time: 1,
        late: 1,
        attendance: 0,
        deleted: false,
      },
      {
        user_id: 23,
        name: 'Leo Paz',
        active: false,
        role: 'leader',
        joined_on: null,
        left_on: '2026-12-10',
        sessions: 2,
        absences: 0,
        in_time: 0,
        late: 0,
        attendance: 1,
        deleted: false,
      },
      {
        user_id: 24,
        name: 'Noa Rey',
        active: true,
        role: null,
        joined_on: null,
        left_on: null,
        sessions: 0,
        absences: 0,
        in_time: 0,
        late: 0,
        attendance: null,
        deleted: false,
      },
    ],
    coverers: [{ user_id: 21, name: 'Ana Gil', taken: 1, leader: 0, follower: 1, deleted: false }],
    ...over,
  };
}

export function studentStats(over: Partial<StudentStats> = {}): StudentStats {
  return {
    term: { id: 7, name: 'Autumn 2026' },
    student: { id: 20, name: 'Eva Ruiz', active: true },
    totals: { sessions: 10, absences: 3, in_time: 2, late: 1, attendance: 0.7, spots_taken: 2 },
    classes: [
      {
        class: classSummary(),
        role: 'follower',
        terms: ['Summer', 'Autumn 2026'],
        sessions: 6,
        absences: 2,
        in_time: 1,
        late: 1,
        attendance: 0.6667,
      },
      {
        class: classSummary({
          id: 11,
          discipline: { id: 2, name: 'Tango', partnered: false, colour: null },
        }),
        role: null,
        terms: ['Autumn 2026'],
        sessions: 4,
        absences: 1,
        in_time: 1,
        late: 0,
        attendance: 0.75,
      },
    ],
    weeks: [
      {
        week: '2026-11-30',
        sessions: 2,
        absences: 1,
        in_time: 1,
        late: 0,
        attendance: 0.5,
        spots: 1,
      },
      {
        week: '2026-12-07',
        sessions: 2,
        absences: 0,
        in_time: 0,
        late: 0,
        attendance: 1,
        spots: 0,
      },
    ],
    spots: [
      {
        id: 90,
        session_id: 120,
        date: '2026-12-03',
        start: '20:00',
        class: classSummary({ id: 12, weekday: 4, starts_at: '20:00' }),
        role: 'leader',
      },
    ],
    absence_limit: { max: 5, used: 3, term_id: 7, term: 'Autumn 2026' },
    ...over,
  };
}

/** The school as everyone gets it when the app starts. */
export function school(over: Partial<School> = {}): School {
  return {
    name: 'Swing Lab',
    timezone: 'Europe/Madrid',
    locale: 'es',
    accent_color: null,
    skin: 'escenario',
    skin_css: null,
    theme_lock: null,
    logo_url: null,
    source_url: null,
    currency: 'EUR',
    achievements: false,
    recaps: false,
    partner_requests: true,
    bulletin_board: false,
    mail_configured: true,
    contact: null,
    ...over,
  };
}

export function schoolSettings(over: Partial<SchoolSettings> = {}): SchoolSettings {
  return {
    school_name: 'Swing Lab',
    timezone: 'Europe/Madrid',
    locale: 'es',
    absence_notice_hours: 4,
    open_spots_enabled: true,
    accent_color: '#0f766e',
    logo_url: '/logo.webp',
    contact_phone: null,
    contact_email: null,
    max_absences_per_term: null,
    recovery_days: null,
    open_spots_from: 1,
    partner_requests_enabled: true,
    waitlist_join_enabled: true,
    bulletin_board_enabled: true,
    push_enabled: true,
    push_people: { on: 0, of: 0 },
    currency: 'EUR',
    skin: 'escenario',
    theme_lock: null,
    achievements_enabled: true,
    achievement_families_off: [],
    recaps_enabled: false,
    recap_days: 60,
    recap_space_mb: 5000,
    two_factor_students: false,
    two_factor_teachers: false,
    two_factor_managers: false,
    erase_former_after_years: null,
    ...over,
  };
}

/** A year of income: Q1 enrolled at 120 a class, Q2 projected, nothing after. */
export function incomeStats(over: Partial<IncomeStats> = {}): IncomeStats {
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `2027-${String(i + 1).padStart(2, '0')}`,
    enrolled: i < 3 ? 400 : 0,
    projected: i >= 3 && i < 6 ? 300 : 0,
    students: i < 6 ? 10 : 0,
    confirmed: i < 3 ? 10 : 0,
    disciplines:
      i < 3
        ? [
            { id: 1, enrolled: 300, projected: 0 },
            { id: 2, enrolled: 100, projected: 0 },
          ]
        : i < 6
          ? [{ id: 1, enrolled: 0, projected: 300 }]
          : [],
  }));
  return {
    currency: 'EUR',
    year: 2027,
    years: [2026, 2027],
    months,
    totals: { enrolled: 1200, projected: 900, students: 12 },
    terms: [
      {
        term: {
          id: 1,
          name: 'Q1 2027',
          starts_on: '2027-01-01',
          ends_on: '2027-03-31',
          price_unit: 'month',
          prices: [
            { price_unit: 'month', price: 40 },
            { price_unit: 'quarter', price: 110 },
          ],
          bundles: [],
        },
        students: 7,
        enrolments: 10,
        to_renew: 0,
        unpriced: 2,
        enrolled: 1200,
        projected: 0,
        plans: [
          { price_unit: 'month', students: 6 },
          { price_unit: 'quarter', students: 4 },
        ],
        bundles: [],
        couples: 0,
        visitors: { count: 0, income: 0, unpriced: 0, unpriced_session_id: null },
      },
      {
        term: {
          id: 2,
          name: 'Q2 2027',
          starts_on: '2027-04-01',
          ends_on: '2027-06-30',
          price_unit: 'term',
          prices: [],
          bundles: [],
        },
        students: 0,
        enrolments: 0,
        to_renew: 8,
        unpriced: 0,
        enrolled: 0,
        projected: 900,
        plans: [{ price_unit: 'term', students: 8 }],
        bundles: [],
        couples: 0,
        visitors: { count: 0, income: 0, unpriced: 0, unpriced_session_id: null },
      },
    ],
    classes: [
      { class: classSummary(), enrolled: 1200, projected: 900, students: 10, visitors: 0 },
      { class: classSummary({ id: 9 }), enrolled: 0, projected: 0.5, students: 1, visitors: 0 },
    ],
    disciplines: [
      { id: 1, name: 'Lindy Hop', enrolled: 900, projected: 900, students: 8, colour: null },
      { id: 2, name: 'Balboa', enrolled: 300, projected: 0, students: 2, colour: null },
      { id: 3, name: 'Shag', enrolled: 0, projected: 0, students: 0, colour: null },
    ],
    ...over,
  };
}

/** Three students who bring in the most: one going on, one drifting away and one who left. */
export function topStudents(over: Partial<TopStudents> = {}): TopStudents {
  const rest = { active: true, projected: 0, enrolments: 1, attendance: 1, drifting: null };
  return {
    currency: 'EUR',
    data: [
      {
        ...rest,
        user_id: 1,
        name: 'Ana',
        enrolled: 900,
        projected: 300,
        enrolments: 4,
        attendance: 0.95,
      },
      {
        ...rest,
        user_id: 2,
        name: 'Bea',
        enrolled: 800,
        attendance: 0.6,
        drifting: { kind: 'missed_row', count: 3 },
      },
      {
        ...rest,
        user_id: 3,
        name: 'Carla',
        active: false,
        enrolled: 700,
        attendance: null,
        drifting: { kind: 'not_back', term: 'Q1 2027' },
      },
    ],
    tied: 2,
    ...over,
  };
}

export function termPrices(over: Partial<TermPrices> = {}): TermPrices {
  return {
    term: { id: 7, name: 'Autumn', price_unit: 'quarter' },
    options: [
      { price_unit: 'month', price: 35 },
      { price_unit: 'quarter', price: 90 },
    ],
    bundles: [],
    visit_price: null,
    classes: [
      {
        class: classSummary(),
        prices: [{ price_unit: 'quarter', price: 120 }],
        visit_price: null,
      },
      { class: classSummary({ id: 9 }), prices: [], visit_price: null },
    ],
    ...over,
  };
}

/** A class in the form of a term: its room holds 30. */
export function classLimit(over: Partial<ClassLimit> = {}): ClassLimit {
  return { class: classSummary(), capacity: 30, max_students: null, ...over };
}

/** A student's term on one card. */
export function wrapUp(over: Partial<TermWrapUp> = {}): TermWrapUp {
  return {
    term: {
      id: 4,
      name: 'January',
      starts_on: '2027-01-01',
      ends_on: '2027-01-31',
      finished: true,
    },
    school: 'Swing Lab',
    name: 'Fede Ruiz',
    summary: {
      held: 4,
      own_danced: 3,
      attendance: 0.75,
      danced: 4,
      minutes: 240,
      spots: 1,
      recoveries: 0,
      notices: 0,
      late: 1,
    },
    top_style: { name: 'Lindy hop', danced: 3 },
    styles: 1,
    longest_run: 3,
    badges: [{ key: 'classes', step: 10, name: null }],
    goal: { classes: 3, reached: true },
    offered: true,
    ...over,
  };
}

/** A student's absences and recoveries: none, unless said otherwise. */
export function absenceList(over: Partial<AbsenceList> = {}): AbsenceList {
  return {
    data: [],
    recoveries: 0,
    recoveries_earned: 0,
    recoveries_used: 0,
    recoveries_expired: 0,
    recovery_days: 30,
    available_recoveries: [],
    cancelled_recoveries: [],
    recovery_uses: [],
    ...over,
  };
}

/** What needs the manager on their Home: nothing, unless a test says so. */
export function dashboardAttention(over: Partial<DashboardAttention> = {}): DashboardAttention {
  return {
    pending_invitations: 0,
    partner_requests: 0,
    mail_configured: true,
    teachers_away: [],
    waitlist: [],
    term_change: null,
    ...over,
  };
}
