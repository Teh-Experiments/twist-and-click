import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { DanceRole } from './models/enrolments.model';
import { PartnerRequestToApprove } from './models/partners.model';

/** Partners in a class, for managers: linking two students, and the requests students make. */
@Injectable({ providedIn: 'root' })
export class CouplesApiService {
  private readonly http = inject(ApiHttpService);

  /** Links two students who are both in the class, from its next date on. */
  link = (c: { dance_class_id: number; term_id: number; user_id: number; partner_id: number }) =>
    this.http.post<{ data: { id: number } }>('manager/couples', c);
  /** Both stay in the class, each on their own from its next date. */
  unlink = (id: number) => this.http.delete<void>(`manager/couples/${id}`);
  /** The leader follows and the follower leads, from the class's next date on. */
  swapRoles = (id: number) => this.http.post<void>(`manager/couples/${id}/swap-roles`);

  requests = () => this.http.get<{ data: PartnerRequestToApprove[] }>('manager/partner-requests');
  /** Links the two; the role is for a partner who is not in the class yet. */
  approve = (id: number, role: DanceRole | null) =>
    this.http.post<{ data: { id: number } }>(`manager/partner-requests/${id}/approve`, {
      role,
    });
  reject = (id: number) => this.http.delete<void>(`manager/partner-requests/${id}`);
}
