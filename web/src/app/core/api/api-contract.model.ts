/**
 * Checks, at build time, that what each service of core/ says it gets still
 * matches what the API answers, as described by api/openapi.json (generated
 * from the Laravel code with Scramble; types in openapi.d.ts by
 * openapi-typescript). The API's own tests compare every answer with that
 * same file, so the two sides cannot drift apart without something failing.
 *
 * When one of these lines stops compiling, update the model in core/models,
 * or the API, so they agree again. A new method of a service needs its line
 * here, or in manager-contract.model.ts for those of the managers: `ng build`
 * says which one is missing.
 */
import type { Checked, Fits, Ok } from './contract.model';
import type { AuthApiService } from '../auth-api.service';
import type { ProfileApiService } from '../profile-api.service';
import type { NoticesApiService } from '../notices-api.service';
import type { PushApiService } from '../push-api.service';
import type { BoardApiService } from '../board-api.service';
import type { StudentApiService } from '../student-api.service';
import type { TeacherApiService } from '../teacher-api.service';
import type { BadgeBoard } from '../models/achievements.model';
import type { Enrolment, RoomUsage } from '../school.model';
import type { InstallStatus } from '../../pages/install/install.service';

export type StudentContract = Checked<
  Omit<StudentApiService, 'achievements' | 'achievementPreferences'>,
  {
    sessions: Ok<'/student/sessions', 'get'>;
    classes: Ok<'/student/classes', 'get'>;
    myClasses: Ok<'/student/classes/overview', 'get'>;
    myClass: Ok<'/student/classes/{class}', 'get'>;
    absences: Ok<'/student/absences', 'get'>;
    reportAbsence: Ok<'/student/sessions/{session}/absence', 'post'>;
    reportAbsences: Ok<'/student/absences', 'post'>;
    spots: Ok<'/student/spots', 'get'>;
    spotAlerts: Ok<'/student/spot-alerts', 'get'>;
    setAllSpotAlerts: Ok<'/student/spot-alerts', 'put'>;
    progress: Ok<'/student/progress', 'get'>;
    levels: Ok<'/student/levels', 'get'>;
    setGoal: Ok<'/student/goal', 'put'>;
    challenges: Ok<'/student/challenges', 'get'>;
    termSummary: Ok<'/student/term-summary', 'get'>;
    partnerRequests: Ok<'/student/partner-requests', 'get'>;
    askPartner: Ok<'/student/partner-requests', 'post'>;
    answerPartner: Ok<'/student/partner-requests/{partnerRequest}', 'put'>;
    waitlists: Ok<'/student/waitlist', 'get'>;
    joinWaitlist: Ok<'/student/waitlist', 'post'>;
    calendarLink: Ok<'/student/calendar-link', 'get'>;
    resetCalendarLink: Ok<'/student/calendar-link/reset', 'post'>;
  }
>;

export type BoardContract = Checked<
  BoardApiService,
  {
    board: Ok<'/student/board', 'get'>;
    options: Ok<'/student/board/options', 'get'>;
    post: Ok<'/student/board', 'post'>;
    answer: Ok<'/student/board/interests/{interest}', 'put'>;
  }
>;

export type TeacherContract = Checked<
  TeacherApiService,
  {
    sessions: Ok<'/teacher/sessions', 'get'>;
    session: Ok<'/teacher/sessions/{session}', 'get'>;
    addVisitor: Ok<'/teacher/sessions/{session}/visitors', 'post'>;
    calendarLink: Ok<'/teacher/calendar-link', 'get'>;
    resetCalendarLink: Ok<'/teacher/calendar-link/reset', 'post'>;
  }
>;

export type AuthContract = Checked<
  AuthApiService,
  {
    session: Ok<'/session', 'get'>;
    login: Ok<'/auth/login', 'post'>;
    twoFactor: Ok<'/auth/two-factor', 'post'>;
    demoLogin: Ok<'/auth/demo', 'post'>;
  }
>;

export type ProfileContract = Checked<
  ProfileApiService,
  {
    saveDetails: Ok<'/profile', 'put'>['user'];
    startTwoFactor: Ok<'/profile/two-factor', 'post'>['data'];
    confirmTwoFactor: Ok<'/profile/two-factor/confirm', 'post'>;
  }
>;

export type NoticesContract = Checked<
  NoticesApiService,
  { list: Ok<'/notices', 'get'>; seen: Ok<'/notices/seen', 'post'> }
>;

export type PushContract = Checked<
  PushApiService,
  {
    status: Ok<'/push', 'get'>;
    addDevice: Ok<'/push/devices', 'post'>;
    choose: Ok<'/push/choices', 'put'>;
    test: Ok<'/push/test', 'post'>;
  }
>;

/**
 * The answers left out above: openapi.json has no `true` or `false`, only
 * boolean, and the rooms come with or without their use.
 */
type Board<T> = Extract<T, { badges: unknown }>;
type AnyBoard = Omit<BadgeBoard, 'enabled' | 'hidden'>;
export type OtherContract = [
  Fits<Board<Ok<'/student/achievements', 'get'>>, AnyBoard>,
  Fits<Board<Ok<'/student/achievements/preferences', 'put'>>, AnyBoard>,
  Fits<Board<Ok<'/manager/students/{student}/achievements', 'get'>>, AnyBoard>,
  Fits<Extract<Ok<'/manager/rooms', 'get'>, { classes_count: number }[]>, RoomUsage[]>,
  Fits<Ok<'/manager/enrolments/{enrolment}', 'delete'>, { data: Enrolment; ended: boolean }>,
  Fits<Ok<'/install/status', 'get'>, InstallStatus>,
];
