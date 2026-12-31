import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import {
  AbsenceNotice,
  CalendarSession,
  CancellationEmails,
  ClassSession,
  CoverOptions,
  SessionDetail,
  TeacherChoice,
  TeacherEmails,
  VisitorInput,
} from './school.model';

/** Another time or room for one date, with who is told. */
export interface DateTimes {
  /** HH:MM at the school. */
  starts_at: string;
  duration_minutes: number;
  room_id: number;
  note?: string | null;
  notify?: boolean;
}

/** Who teaches one date; nobody at all stands for the usual teachers. */
export interface DateTeachers {
  teacher_ids: number[];
  /** Someone without an account. */
  teacher_name: string | null;
  note?: string | null;
  notify?: boolean;
}

/** The dates of the weekly classes for managers: who comes to each, and what changes on it. */
@Injectable({ providedIn: 'root' })
export class SessionDatesApiService {
  private readonly http = inject(ApiHttpService);

  list = (from: string, to: string) =>
    this.http.get<{ data: CalendarSession[]; timezone: string }>('manager/sessions', { from, to });
  get = (id: number) => this.http.get<{ data: SessionDetail }>(`manager/sessions/${id}`);
  /**
   * Cancelling a date emails the students expected at it, with the note,
   * unless `notify` is false. Back on, `spots_freed` says how many of its
   * students gave back a spot taken meanwhile in another class at that hour.
   */
  update = (
    id: number,
    changes: Partial<Pick<ClassSession, 'status' | 'open_spots_blocked'>> & {
      note?: string | null;
      notify?: boolean;
    },
  ) =>
    this.http.patch<{
      data: ClassSession;
      emails: CancellationEmails | null;
      spots_freed: number;
    }>(`manager/sessions/${id}`, changes);
  /** The class's usual time and room put the date back in line with it. `spots_freed` as above, for the new hour. */
  changeTimes = (sessionId: number, times: DateTimes) =>
    this.http.put<{ data: ClassSession; emails: CancellationEmails | null; spots_freed: number }>(
      `manager/sessions/${sessionId}/times`,
      times,
    );

  /** The teachers to choose from for a date, and whether each one can. */
  teacherChoices = (sessionId: number) =>
    this.http
      .get<{ data: TeacherChoice[] }>(`manager/sessions/${sessionId}/teachers`)
      .then((r) => r.data);
  changeTeachers = (sessionId: number, teachers: DateTeachers) =>
    this.http.put<{ data: ClassSession; emails: TeacherEmails | null }>(
      `manager/sessions/${sessionId}/teachers`,
      teachers,
    );

  recordAbsence = (sessionId: number, userId: number) =>
    this.http.post<{ data: AbsenceNotice }>(`manager/sessions/${sessionId}/absences`, {
      user_id: userId,
    });
  /**
   * With a recovery already used or the place covered it asks first: a 409
   * with confirm_required (see askFirst), and `confirm` goes ahead.
   */
  removeAbsence = (id: number, confirm = false) =>
    this.http.delete(`manager/absences/${id}`, { confirm });
  releaseSpot = (claimId: number) => this.http.delete(`manager/spots/${claimId}`);

  /** The role a date is short of and who could fill it, the best first. */
  coverOptions = (sessionId: number) =>
    this.http
      .get<{ data: CoverOptions }>(`manager/sessions/${sessionId}/cover`)
      .then((r) => r.data);
  /** Puts a student in the missing role, only that day. */
  cover = (sessionId: number, userId: number, notify: boolean) =>
    this.http.post<{ emails: CancellationEmails | null }>(`manager/sessions/${sessionId}/cover`, {
      user_id: userId,
      notify,
    });

  /** Someone without an account who comes to this date only. */
  addVisitor = (sessionId: number, visitor: VisitorInput) =>
    this.http.post<{ data: { id: number } }>(`manager/sessions/${sessionId}/visitors`, visitor);
  /** What a visitor pays; null is the class's price for a single class. */
  priceVisitor = (id: number, price: number | null) =>
    this.http.patch(`manager/visitors/${id}`, { price });
  removeVisitor = (id: number) => this.http.delete(`manager/visitors/${id}`);

  /** Marks a teacher's "I can't teach it" as sorted out, or not yet. */
  settleTeacher = (absenceId: number, handled: boolean) =>
    this.http.put(`manager/teacher-absences/${absenceId}`, { handled });
}
