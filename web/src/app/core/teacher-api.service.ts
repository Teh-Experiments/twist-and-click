import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { TeacherScope, TeacherSession, TeacherSessionDetail, VisitorInput } from './school.model';

/** The logged-in teacher's calendar, who didn't come or won't, and the dates they can't teach. */
@Injectable({ providedIn: 'root' })
export class TeacherApiService {
  private readonly http = inject(ApiHttpService);

  sessions = (from: string, to: string) =>
    this.http.get<{ data: TeacherSession[]; timezone: string; scope: TeacherScope }>(
      `teacher/sessions`,
      { from, to },
    );

  session = (id: number) => this.http.get<{ data: TeacherSessionDetail }>(`teacher/sessions/${id}`);

  markNoShow = (sessionId: number, userId: number) =>
    this.http.post(`teacher/sessions/${sessionId}/no-shows`, { user_id: userId });

  /** A student told them they can't come to a class that has not started. */
  recordNotice = (sessionId: number, userId: number) =>
    this.http.post(`teacher/sessions/${sessionId}/absences`, { user_id: userId });

  /** Takes back a mark, or a notice they recorded before the class. */
  removeNoShow = (absenceId: number, confirm = false) =>
    this.http.delete(`teacher/absences/${absenceId}`, { confirm });

  /** Someone turned up for this class only. They can take back the ones they added. */
  addVisitor = (sessionId: number, visitor: VisitorInput) =>
    this.http.post<{ data: { id: number } }>(`teacher/sessions/${sessionId}/visitors`, visitor);
  removeVisitor = (id: number) => this.http.delete(`teacher/visitors/${id}`);

  /** Tells the school they can't teach a date of theirs, and takes it back. */
  cannotTeach = (sessionId: number, note: string | null) =>
    this.http.post(`teacher/sessions/${sessionId}/away`, { note });
  canTeach = (sessionId: number) => this.http.delete(`teacher/sessions/${sessionId}/away`);

  /** The private link calendar apps subscribe to: the classes they teach. */
  calendarLink = () => this.http.get<{ url: string }>(`teacher/calendar-link`);
  resetCalendarLink = () => this.http.post<{ url: string }>(`teacher/calendar-link/reset`);
}
