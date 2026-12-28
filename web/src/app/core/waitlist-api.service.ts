import { Injectable, inject } from '@angular/core';
import { ManagerHttpService } from './manager-http.service';
import { ClassWaitlist, DanceRole, PlaceGiven, WaitlistEntry } from './school.model';

/** The waiting lists of the classes, for managers. */
@Injectable({ providedIn: 'root' })
export class WaitlistApiService {
  private readonly http = inject(ManagerHttpService);

  list = (classId: number) => this.http.get<ClassWaitlist>(`classes/${classId}/waitlist`);
  /** Whether or not the class is full. */
  add = (classId: number, e: { user_id: number; role: DanceRole | null }) =>
    this.http.post<{ data: WaitlistEntry }>(`classes/${classId}/waitlist`, e);
  /** Enrols them from the class's next date in that term, which takes them off the list. */
  givePlace = (id: number, to: { term_id: number; role: DanceRole | null; notify: boolean }) =>
    this.http.post<PlaceGiven>(`waitlist/${id}/enrol`, to);
  /** They are not told. */
  remove = (id: number) => this.http.delete<void>(`waitlist/${id}`);
}
