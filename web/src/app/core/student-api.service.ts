import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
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
  private readonly http = inject(HttpClient);

  sessions = (from: string, to: string) =>
    firstValueFrom(
      this.http.get<{
        data: StudentSession[];
        holidays: Holiday[];
        timezone: string;
        notice_hours: number;
        absence_limit?: { max: number; used: Record<string, number> } | null;
      }>('api/student/sessions', {
        params: { from, to },
      }),
    );
  classes = () => firstValueFrom(this.http.get<{ data: Enrolment[] }>('api/student/classes'));
  /** "My classes": each class with its next date and how it is going, and those they took before. */
  myClasses = () => firstValueFrom(this.http.get<MyClasses>('api/student/classes/overview'));
  /** One of their classes date by date, in the term asked for or the one running. */
  myClass = (classId: number, termId?: number) =>
    firstValueFrom(
      this.http.get<MyClassDetail>(`api/student/classes/${classId}`, {
        params: termId ? { term_id: termId } : {},
      }),
    );
  absences = () => firstValueFrom(this.http.get<AbsenceList>('api/student/absences'));
  reportAbsence = (sessionId: number) =>
    firstValueFrom(
      this.http.post<{ data: Absence }>(`api/student/sessions/${sessionId}/absence`, {}),
    );
  /** "I'll be away": one notice for each of these dates, all or none. */
  reportAbsences = (sessionIds: number[]) =>
    firstValueFrom(
      this.http.post<{ data: Absence[]; late: number }>('api/student/absences', {
        session_ids: sessionIds,
      }),
    );
  withdrawAbsence = (sessionId: number) =>
    firstValueFrom(this.http.delete(`api/student/sessions/${sessionId}/absence`));
  spots = () =>
    firstValueFrom(
      this.http.get<{
        enabled: boolean;
        available: AvailableSpot[];
        mine: MySpot[];
        /** The pause that keeps spots from them now, if any. */
        pause: { starts_on: string; ends_on: string | null } | null;
        timezone: string;
      }>('api/student/spots'),
    );
  takeSpot = (sessionId: number) =>
    firstValueFrom(this.http.post(`api/student/sessions/${sessionId}/spot`, {}));
  releaseMySpot = (sessionId: number) =>
    firstValueFrom(this.http.delete(`api/student/sessions/${sessionId}/spot`));
  /** The classes the student could cover, and whether they want to hear about each. */
  spotAlerts = () =>
    firstValueFrom(this.http.get<{ data: SpotAlertChoice[] }>('api/student/spot-alerts'));
  setSpotAlert = (classId: number, enabled: boolean) =>
    firstValueFrom(this.http.put(`api/student/spot-alerts/${classId}`, { enabled }));
  /** The same for every one of them, in one go. */
  setAllSpotAlerts = (enabled: boolean) =>
    firstValueFrom(
      this.http.put<{ data: SpotAlertChoice[] }>('api/student/spot-alerts', { enabled }),
    );
  /** How much and how steadily they have danced, in this term, this year or ever. */
  progress = (period: ProgressPeriod) =>
    firstValueFrom(this.http.get<StudentProgress>('api/student/progress', { params: { period } }));

  /** Their level in each dance style, role by role. */
  levels = () => firstValueFrom(this.http.get<MyLevels>('api/student/levels'));
  /** Their badges; asking also works out what they have earned by now. */
  achievements = () => firstValueFrom(this.http.get<Achievements>('api/student/achievements'));
  achievementsSeen = () => firstValueFrom(this.http.post('api/student/achievements/seen', {}));
  achievementPreferences = (body: { hidden?: boolean; pinned?: string[] }) =>
    firstValueFrom(this.http.put<Achievements>('api/student/achievements/preferences', body));
  /** Their own goal of classes for a term, the one running; null takes it away. */
  setGoal = (termId: number, classes: number | null) =>
    firstValueFrom(
      this.http.put<{ classes: number | null }>('api/student/goal', { term_id: termId, classes }),
    );
  /** The school's challenges they are part of, with their own share. */
  challenges = () => firstValueFrom(this.http.get<{ data: Challenge[] }>('api/student/challenges'));
  /** Their term on one card: the one asked for, or the one Home offers now. */
  termSummary = (termId?: number) =>
    firstValueFrom(
      this.http.get<TermWrapUp>('api/student/term-summary', {
        params: termId ? { term_id: termId } : {},
      }),
    );
  /** Requests to be partners in a class: sent, and waiting for their answer. */
  partnerRequests = () =>
    firstValueFrom(this.http.get<MyPartnerRequests>('api/student/partner-requests'));
  askPartner = (request: { dance_class_id: number; term_id: number; email: string }) =>
    firstValueFrom(
      this.http.post<{ data: PartnerRequest }>('api/student/partner-requests', request),
    );
  answerPartner = (id: number, accept: boolean) =>
    firstValueFrom(
      this.http.put<{ data: PartnerRequest }>(`api/student/partner-requests/${id}`, { accept }),
    );
  /** Takes a request back, or hides one already answered. */
  clearPartnerRequest = (id: number) =>
    firstValueFrom(this.http.delete<void>(`api/student/partner-requests/${id}`));
  /** The waiting lists they are on, and the full classes they can wait for. */
  waitlists = () => firstValueFrom(this.http.get<MyWaitlists>('api/student/waitlist'));
  joinWaitlist = (to: { dance_class_id: number; role: DanceRole | null }) =>
    firstValueFrom(this.http.post<{ data: MyWaitlistEntry }>('api/student/waitlist', to));
  leaveWaitlist = (id: number) =>
    firstValueFrom(this.http.delete<void>(`api/student/waitlist/${id}`));
  /** The private link calendar apps subscribe to. */
  calendarLink = () => firstValueFrom(this.http.get<{ url: string }>('api/student/calendar-link'));
  resetCalendarLink = () =>
    firstValueFrom(this.http.post<{ url: string }>('api/student/calendar-link/reset', {}));
}
