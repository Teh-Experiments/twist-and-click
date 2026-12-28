import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { TeacherScope, TeacherSession, TeacherSessionDetail, VisitorInput } from './school.model';

const BASE = 'api/teacher';

/** The logged-in teacher's calendar, who didn't come or won't, and the dates they can't teach. */
@Injectable({ providedIn: 'root' })
export class TeacherApiService {
  private readonly http = inject(HttpClient);

  sessions = (from: string, to: string) =>
    firstValueFrom(
      this.http.get<{ data: TeacherSession[]; timezone: string; scope: TeacherScope }>(
        `${BASE}/sessions`,
        { params: { from, to } },
      ),
    );

  session = (id: number) =>
    firstValueFrom(this.http.get<{ data: TeacherSessionDetail }>(`${BASE}/sessions/${id}`));

  markNoShow = (sessionId: number, userId: number) =>
    firstValueFrom(this.http.post(`${BASE}/sessions/${sessionId}/no-shows`, { user_id: userId }));

  /** A student told them they can't come to a class that has not started. */
  recordNotice = (sessionId: number, userId: number) =>
    firstValueFrom(this.http.post(`${BASE}/sessions/${sessionId}/absences`, { user_id: userId }));

  /** Takes back a mark, or a notice they recorded before the class. */
  removeNoShow = (absenceId: number, confirm = false) =>
    firstValueFrom(this.http.delete(`${BASE}/absences/${absenceId}${confirm ? '?confirm=1' : ''}`));

  /** Someone turned up for this class only. They can take back the ones they added. */
  addVisitor = (sessionId: number, visitor: VisitorInput) =>
    firstValueFrom(
      this.http.post<{ data: { id: number } }>(`${BASE}/sessions/${sessionId}/visitors`, visitor),
    );
  removeVisitor = (id: number) => firstValueFrom(this.http.delete(`${BASE}/visitors/${id}`));

  /** Tells the school they can't teach a date of theirs, and takes it back. */
  cannotTeach = (sessionId: number, note: string | null) =>
    firstValueFrom(this.http.post(`${BASE}/sessions/${sessionId}/away`, { note }));
  canTeach = (sessionId: number) =>
    firstValueFrom(this.http.delete(`${BASE}/sessions/${sessionId}/away`));

  /** The private link calendar apps subscribe to: the classes they teach. */
  calendarLink = () => firstValueFrom(this.http.get<{ url: string }>(`${BASE}/calendar-link`));
  resetCalendarLink = () =>
    firstValueFrom(this.http.post<{ url: string }>(`${BASE}/calendar-link/reset`, {}));
}
