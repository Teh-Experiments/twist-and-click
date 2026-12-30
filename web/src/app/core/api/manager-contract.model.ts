/** The managers' part of the checks that api-contract.model.ts explains. */
import type { Checked, Ok } from './contract.model';
import type { BadgesApiService } from '../badges-api.service';
import type { ClassesApiService } from '../classes-api.service';
import type { CouplesApiService } from '../couples-api.service';
import type { EngagementApiService } from '../engagement-api.service';
import type { EventsApiService } from '../events-api.service';
import type { HolidaysApiService } from '../holidays-api.service';
import type { RecapsApiService } from '../recaps-api.service';
import type { SettingsApiService } from '../settings-api.service';
import type { SystemApiService } from '../system-api.service';
import type { SetupApiService } from '../setup-api.service';
import type { StudentsApiService } from '../students-api.service';
import type { StatsApiService } from '../stats-api.service';
import type { StaffApiService } from '../staff-api.service';
import type { EnrolmentsApiService } from '../enrolments-api.service';
import type { SessionDatesApiService } from '../session-dates-api.service';
import type { SkinsApiService } from '../skins-api.service';
import type { TermChangeApiService } from '../term-change-api.service';
import type { WaitlistApiService } from '../waitlist-api.service';

export type BadgesContract = Checked<
  Omit<BadgesApiService, 'ofStudent'>,
  {
    list: Ok<'/manager/badges', 'get'>;
    awards: Ok<'/manager/badges/{badge}/awards', 'get'>;
    create: Ok<'/manager/badges', 'post'>;
    update: Ok<'/manager/badges/{badge}', 'put'>;
    award: Ok<'/manager/badges/{badge}/awards', 'post'>;
  }
>;

export type ClassesContract = Checked<
  ClassesApiService,
  {
    classes: Ok<'/manager/classes', 'get'>['data'];
    create: Ok<'/manager/classes', 'post'>['data'];
    update: Ok<'/manager/classes/{class}', 'put'>;
    reach: Ok<'/manager/classes/{class}/reach', 'get'>;
    cancelChange: Ok<'/manager/classes/{class}/schedule-change', 'delete'>;
  }
>;

export type CouplesContract = Checked<
  CouplesApiService,
  {
    link: Ok<'/manager/couples', 'post'>;
    requests: Ok<'/manager/partner-requests', 'get'>;
    approve: Ok<'/manager/partner-requests/{partnerRequest}/approve', 'post'>;
  }
>;

export type EngagementContract = Checked<
  EngagementApiService,
  {
    drifting: Ok<'/manager/students/drifting', 'get'>;
    reachedOut: Ok<'/manager/students/{student}/reached-out', 'put'>;
    remindToRenew: Ok<'/manager/students/reminders', 'post'>;
    addPause: Ok<'/manager/students/{student}/pauses', 'post'>;
    updatePause: Ok<'/manager/pauses/{pause}', 'put'>;
    challenges: Ok<'/manager/challenges', 'get'>;
    createChallenge: Ok<'/manager/challenges', 'post'>;
    updateChallenge: Ok<'/manager/challenges/{challenge}', 'put'>;
  }
>;

export type EventsContract = Checked<
  EventsApiService,
  {
    list: Ok<'/events', 'get'>;
    get: Ok<'/events/{event}', 'get'>;
    seen: Ok<'/events/seen', 'post'>;
    preferences: Ok<'/events/preferences', 'put'>;
    all: Ok<'/manager/events', 'get'>;
    one: Ok<'/manager/events/{event}', 'get'>;
    create: Ok<'/manager/events', 'post'>;
    update: Ok<'/manager/events/{event}', 'put'>;
    duplicate: Ok<'/manager/events/{event}/duplicate', 'post'>;
    conflicts: Ok<'/manager/events/conflicts', 'post'>;
  }
>;

export type HolidaysContract = Checked<
  HolidaysApiService,
  {
    list: Ok<'/manager/holidays', 'get'>;
    create: Ok<'/manager/holidays', 'post'>;
    update: Ok<'/manager/holidays/{holiday}', 'put'>;
    remove: Ok<'/manager/holidays/{holiday}', 'delete'>;
    preview: Ok<'/manager/holidays/preview', 'get'>;
    removal: Ok<'/manager/holidays/preview', 'get'>;
  }
>;

export type RecapsContract = Checked<
  RecapsApiService,
  {
    list: Ok<'/recaps', 'get'>;
    seen: Ok<'/recaps/seen', 'post'>;
    start: Ok<'/sessions/{session}/recap', 'post'>;
    piece: Ok<'/recaps/{recap}/pieces', 'put'>;
    finish: Ok<'/recaps/{recap}/finish', 'post'>;
    setNote: Ok<'/sessions/{session}/note', 'put'>;
  }
>;

export type SettingsContract = Checked<
  SettingsApiService,
  {
    settings: Ok<'/manager/settings', 'get'>;
    saveSettings: Ok<'/manager/settings', 'put'>;
  }
>;

export type SystemContract = Checked<
  // A downloaded copy is a file, not JSON.
  Omit<SystemApiService, 'downloadBackup'>,
  {
    system: Ok<'/manager/system', 'get'>;
    updateDatabase: Ok<'/manager/system/update', 'post'>;
    saveMail: Ok<'/manager/system/mail', 'put'>;
    sendTestEmail: Ok<'/manager/system/test-email', 'post'>;
    outbox: Ok<'/manager/system/outbox', 'get'>;
    retryOutbox: Ok<'/manager/system/outbox/retry', 'post'>;
    backups: Ok<'/manager/system/backups', 'get'>['data'];
    createBackup: Ok<'/manager/system/backups', 'post'>;
    restoreBackup: Ok<'/manager/system/backups/{name}/restore', 'post'>;
    setUpdateCheck: Ok<'/manager/system/update-check', 'put'>;
    setSource: Ok<'/manager/system/source', 'put'>;
    health: Ok<'/manager/system/health', 'get'>;
    activity: Ok<'/manager/system/activity', 'get'>['data'];
    diagnostics: Ok<'/manager/system/diagnostics', 'get'>['text'];
    setHttps: Ok<'/manager/system/https', 'put'>;
  }
>;

export type SetupContract = Checked<
  Omit<SetupApiService, 'roomUsage'>,
  {
    disciplines: Ok<'/manager/disciplines', 'get'>;
    disciplineUsage: Ok<'/manager/disciplines', 'get'>;
    createDiscipline: Ok<'/manager/disciplines', 'post'>;
    updateDiscipline: Ok<'/manager/disciplines/{discipline}', 'put'>;
    createLevel: Ok<'/manager/disciplines/{discipline}/levels', 'post'>;
    updateLevel: Ok<'/manager/levels/{level}', 'put'>;
    reorderLevels: Ok<'/manager/disciplines/{discipline}/levels/order', 'put'>;
    rooms: Ok<'/manager/rooms', 'get'>;
    createRoom: Ok<'/manager/rooms', 'post'>;
    updateRoom: Ok<'/manager/rooms/{room}', 'put'>;
    terms: Ok<'/manager/terms', 'get'>;
    createTerm: Ok<'/manager/terms', 'post'>;
    updateTerm: Ok<'/manager/terms/{term}', 'put'>;
    classLimits: Ok<'/manager/class-limits', 'get'>;
    termPrices: Ok<'/manager/terms/{term}/prices', 'get'>;
    saveTermPrices: Ok<'/manager/terms/{term}/prices', 'put'>;
  }
>;

export type StudentsContract = Checked<
  StudentsApiService,
  {
    studentAbsences: Ok<'/manager/students/{student}/absences', 'get'>;
    studentLevels: Ok<'/manager/students/{student}/levels', 'get'>;
    useRecovery: Ok<'/manager/students/{student}/recoveries', 'post'>;
    undoRecovery: Ok<'/manager/recoveries/{use}', 'delete'>;
    students: Ok<'/manager/students', 'get'>;
    student: Ok<'/manager/students/{student}', 'get'>;
    createStudent: Ok<'/manager/students', 'post'>;
    updateStudent: Ok<'/manager/students/{student}', 'put'>;
    inviteStudent: Ok<'/manager/students/{student}/invite', 'post'>;
    checkImport: Ok<'/manager/students/import/check', 'post'>;
    importStudents: Ok<'/manager/students/import', 'post'>;
    inviteStudents: Ok<'/manager/students/invitations', 'post'>;
  }
>;

export type StatsContract = Checked<
  StatsApiService,
  {
    stats: Ok<'/manager/stats', 'get'>;
    studentStats: Ok<'/manager/stats/students/{student}', 'get'>;
    income: Ok<'/manager/stats/income', 'get'>;
    topStudents: Ok<'/manager/stats/top-students', 'get'>;
    classStats: Ok<'/manager/stats/classes/{class}', 'get'>;
    dashboard: Ok<'/manager/dashboard', 'get'>;
  }
>;

export type StaffContract = Checked<
  StaffApiService,
  {
    managers: Ok<'/manager/managers', 'get'>;
    createManager: Ok<'/manager/managers', 'post'>;
    updateManager: Ok<'/manager/managers/{manager}', 'put'>;
    inviteManager: Ok<'/manager/managers/{manager}/invite', 'post'>;
    teachers: Ok<'/manager/teachers', 'get'>;
    createTeacher: Ok<'/manager/teachers', 'post'>;
    updateTeacher: Ok<'/manager/teachers/{teacher}', 'put'>;
    inviteTeacher: Ok<'/manager/teachers/{teacher}/invite', 'post'>;
  }
>;

export type EnrolmentsContract = Checked<
  Omit<EnrolmentsApiService, 'unenrol'>,
  {
    termOverview: Ok<'/manager/terms/{term}/enrolments', 'get'>;
    roster: Ok<'/manager/classes/{class}/enrolments', 'get'>;
    enrol: Ok<'/manager/enrolments', 'post'>;
    changeRole: Ok<'/manager/enrolments/{enrolment}', 'put'>;
    changePlan: Ok<'/manager/enrolments/{enrolment}', 'put'>;
    updateEnrolmentDates: Ok<'/manager/enrolments/{enrolment}', 'put'>;
    moveEnrolment: Ok<'/manager/enrolments/{enrolment}/move', 'post'>;
  }
>;

export type SessionDatesContract = Checked<
  SessionDatesApiService,
  {
    sessions: Ok<'/manager/sessions', 'get'>;
    session: Ok<'/manager/sessions/{session}', 'get'>;
    recordAbsence: Ok<'/manager/sessions/{session}/absences', 'post'>;
    updateSession: Ok<'/manager/sessions/{session}', 'patch'>;
    changeTimes: Ok<'/manager/sessions/{session}/times', 'put'>;
    teacherChoices: Ok<'/manager/sessions/{session}/teachers', 'get'>['data'];
    changeTeachers: Ok<'/manager/sessions/{session}/teachers', 'put'>;
    coverOptions: Ok<'/manager/sessions/{session}/cover', 'get'>['data'];
    cover: Ok<'/manager/sessions/{session}/cover', 'post'>;
    addVisitor: Ok<'/manager/sessions/{session}/visitors', 'post'>;
  }
>;

export type SkinsContract = Checked<
  SkinsApiService,
  { list: Ok<'/manager/skins', 'get'>; import: Ok<'/manager/skins', 'post'>['data'] }
>;

export type TermChangeContract = Checked<
  TermChangeApiService,
  {
    load: Ok<'/manager/term-change', 'get'>;
    mark: Ok<'/manager/term-change/{term}/students/{student}', 'put'>;
    enrol: Ok<'/manager/term-change/{term}/enrol', 'post'>;
    renewable: Ok<'/manager/terms/{term}/renewable', 'get'>;
    renew: Ok<'/manager/terms/{term}/renew', 'post'>;
  }
>;

export type WaitlistContract = Checked<
  WaitlistApiService,
  {
    list: Ok<'/manager/classes/{class}/waitlist', 'get'>;
    add: Ok<'/manager/classes/{class}/waitlist', 'post'>;
    givePlace: Ok<'/manager/waitlist/{entry}/enrol', 'post'>;
  }
>;
