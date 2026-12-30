import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { CancellationEmails, DanceClass, DanceClassInput } from './school.model';

/** A saved class, and what saving it did besides. */
export interface SavedClass {
  data: DanceClass;
  /** The emails about its new day, time or room; null when none were asked for. */
  emails: CancellationEmails | null;
  /** Its students who gave back a spot in another class, at an hour this one now has. */
  spots_freed: number;
  /** The hour today's class keeps, when it is not the one just saved. */
  today_at: string | null;
}

/** How many students a change reaches, and whether they can be emailed. */
export interface ClassReach {
  students: number;
  mail_configured: boolean;
}

/** The weekly classes. `confirm` accepts what a 409 asks about: dates with notices or spots that go, two classes at once. */
@Injectable({ providedIn: 'root' })
export class ClassesApiService {
  private readonly http = inject(ApiHttpService);

  list = async () => (await this.http.get<{ data: DanceClass[] }>('manager/classes')).data;
  create = async (c: DanceClassInput & { confirm?: boolean }) =>
    (await this.http.post<{ data: DanceClass }>('manager/classes', c)).data;
  /** Only what changes: the rest stays as it is. */
  update = (id: number, c: Partial<DanceClassInput> & { confirm?: boolean }) =>
    this.http.put<SavedClass>(`manager/classes/${id}`, c);
  remove = (id: number, confirm = false) => this.http.delete(`manager/classes/${id}`, { confirm });
  /** The students a change from this date is for. */
  reach = (id: number, from: string) =>
    this.http.get<ClassReach>(`manager/classes/${id}/reach`, { from });
  /** Takes back the change that has not arrived yet. */
  cancelChange = (id: number, options: { notify: boolean; confirm: boolean }) =>
    this.http.delete<SavedClass>(`manager/classes/${id}/schedule-change`, options);
}
