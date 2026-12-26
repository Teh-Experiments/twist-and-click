import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DanceRole } from './models/enrolments.model';
import { PartnerRequestToApprove } from './models/partners.model';

/** Partners in a class, for managers: linking two students, and the requests students make. */
@Injectable({ providedIn: 'root' })
export class CouplesApiService {
  private readonly http = inject(HttpClient);

  /** Links two students who are both in the class, from its next date on. */
  link = (c: { dance_class_id: number; term_id: number; user_id: number; partner_id: number }) =>
    firstValueFrom(this.http.post<{ data: { id: number } }>('api/manager/couples', c));
  /** Both stay in the class, each on their own from its next date. */
  unlink = (id: number) => firstValueFrom(this.http.delete<void>(`api/manager/couples/${id}`));
  /** The leader follows and the follower leads, from the class's next date on. */
  swapRoles = (id: number) =>
    firstValueFrom(this.http.post<void>(`api/manager/couples/${id}/swap-roles`, {}));

  requests = () =>
    firstValueFrom(
      this.http.get<{ data: PartnerRequestToApprove[] }>('api/manager/partner-requests'),
    );
  /** Links the two; the role is for a partner who is not in the class yet. */
  approve = (id: number, role: DanceRole | null) =>
    firstValueFrom(
      this.http.post<{ data: { id: number } }>(`api/manager/partner-requests/${id}/approve`, {
        role,
      }),
    );
  reject = (id: number) =>
    firstValueFrom(this.http.delete<void>(`api/manager/partner-requests/${id}`));
}
