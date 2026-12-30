import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import {
  Absence,
  AbsenceList,
  AvailableSpot,
  DanceRole,
  Enrolment,
  Holiday,
  MyPartnerRequests,
  MySpot,
  MyWaitlistEntry,
  MyWaitlists,
  PartnerRequest,
  SpotAlertChoice,
  StudentSession,
} from './school.model';
import { Achievements } from './models/achievements.model';
import { Challenge, TermWrapUp } from './models/engagement.model';
import { MyLevels } from './models/levels.model';
import { ProgressPeriod, StudentProgress } from './models/progress.model';
import { MyClassDetail, MyClasses } from './models/student-classes.model';

/** The logged-in student's own calendar. */
@Injectable({ providedIn: 'root' })
export class StudentApiService {
  private readonly http = inject(ApiHttpService);

  sessions = (from: string, to: string) =>
    this.http.get<{
      data: StudentSession[];
      holidays: Holiday[];
      timezone: string;
      notice_hours: number;
      absence_limit: { max: number; used: Record<string, number> } | null;
    }>('student/sessions', { from, to });
  classes = () => this.http.get<{ data: Enrolment[] }>('student/classes');
  /** "My classes": each class with its next date and how it is going, and those they took before. */
  myClasses = () => this.http.get<MyClasses>('student/classes/overview');
  /** One of their classes date by date, in the term asked for or the one running. */
  myClass = (classId: number, termId?: number) =>
    this.http.get<MyClassDetail>(`student/classes/${classId}`, { term_id: termId });
  absences = () => this.http.get<AbsenceList>('student/absences');
  reportAbsence = (sessionId: number) =>
    this.http.post<{ data: Absence }>(`student/sessions/${sessionId}/absence`);
  /** "I'll be away": one notice for each of these dates, all or none. */
  reportAbsences = (sessionIds: number[]) =>
    this.http.post<{ data: Absence[]; late: number }>('student/absences', {
      session_ids: sessionIds,
    });
  withdrawAbsence = (sessionId: number) =>
    this.http.delete(`student/sessions/${sessionId}/absence`);
  spots = () =>
    this.http.get<{
      enabled: boolean;
      available: AvailableSpot[];
      mine: MySpot[];
      /** The pause that keeps spots from them now, if any. */
      pause: { starts_on: string; ends_on: string | null } | null;
      timezone: string;
    }>('student/spots');
  takeSpot = (sessionId: number) => this.http.post(`student/sessions/${sessionId}/spot`);
  releaseMySpot = (sessionId: number) => this.http.delete(`student/sessions/${sessionId}/spot`);
  /** The classes the student could cover, and whether they want to hear about each. */
  spotAlerts = () => this.http.get<{ data: SpotAlertChoice[] }>('student/spot-alerts');
  setSpotAlert = (classId: number, enabled: boolean) =>
    this.http.put(`student/spot-alerts/${classId}`, { enabled });
  /** The same for every one of them, in one go. */
  setAllSpotAlerts = (enabled: boolean) =>
    this.http.put<{ data: SpotAlertChoice[] }>('student/spot-alerts', { enabled });
  /** How much and how steadily they have danced, in this term, this year or ever. */
  progress = (period: ProgressPeriod) =>
    this.http.get<StudentProgress>('student/progress', { period });

  /** Their level in each dance style, role by role. */
  levels = () => this.http.get<MyLevels>('student/levels');
  /** Their badges; asking also works out what they have earned by now. */
  achievements = () => this.http.get<Achievements>('student/achievements');
  achievementsSeen = () => this.http.post('student/achievements/seen');
  achievementPreferences = (body: { hidden?: boolean; pinned?: string[] }) =>
    this.http.put<Achievements>('student/achievements/preferences', body);
  /** Their own goal of classes for a term, the one running; null takes it away. */
  setGoal = (termId: number, classes: number | null) =>
    this.http.put<{ classes: number | null }>('student/goal', { term_id: termId, classes });
  /** The school's challenges they are part of, with their own share. */
  challenges = () => this.http.get<{ data: Challenge[] }>('student/challenges');
  /** Their term on one card: the one asked for, or the one Home offers now. */
  termSummary = (termId?: number) =>
    this.http.get<TermWrapUp>('student/term-summary', { term_id: termId });
  /** Requests to be partners in a class: sent, and waiting for their answer. */
  partnerRequests = () => this.http.get<MyPartnerRequests>('student/partner-requests');
  askPartner = (request: { dance_class_id: number; term_id: number; email: string }) =>
    this.http.post<{ data: PartnerRequest }>('student/partner-requests', request);
  answerPartner = (id: number, accept: boolean) =>
    this.http.put<{ data: PartnerRequest }>(`student/partner-requests/${id}`, { accept });
  /** Takes a request back, or hides one already answered. */
  clearPartnerRequest = (id: number) => this.http.delete<void>(`student/partner-requests/${id}`);
  /** The waiting lists they are on, and the full classes they can wait for. */
  waitlists = () => this.http.get<MyWaitlists>('student/waitlist');
  joinWaitlist = (to: { dance_class_id: number; role: DanceRole | null }) =>
    this.http.post<{ data: MyWaitlistEntry }>('student/waitlist', to);
  leaveWaitlist = (id: number) => this.http.delete<void>(`student/waitlist/${id}`);
  /** The private link calendar apps subscribe to. */
  calendarLink = () => this.http.get<{ url: string }>('student/calendar-link');
  resetCalendarLink = () => this.http.post<{ url: string }>('student/calendar-link/reset');
}
