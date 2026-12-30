import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import {
  SentEmails,
  PriceUnit,
  ClassWithCounts,
  DanceRole,
  Enrolment,
  EnrolmentMove,
  TermDates,
} from './school.model';

/** Who is in which class in a term. */
@Injectable({ providedIn: 'root' })
export class EnrolmentsApiService {
  private readonly http = inject(ApiHttpService);

  termOverview = (termId: number) =>
    this.http.get<{ term: TermDates; classes: ClassWithCounts[] }>(
      `manager/terms/${termId}/enrolments`,
    );
  roster = (classId: number, termId: number) =>
    this.http.get<{ data: Enrolment[] }>(`manager/classes/${classId}/enrolments`, {
      term_id: termId,
    });
  enrol = (e: {
    user_id: number;
    dance_class_id: number;
    term_id: number;
    role: DanceRole | null;
    /** The term's price option the student pays; empty for its default. */
    price_unit?: PriceUnit | null;
    /** Leave out to start from the class's next date when the term has started. */
    starts_on?: string | null;
    /** Enrols them too, if needed, and links the two; the role goes with the student's if left out. */
    partner?: { user_id: number; role?: DanceRole | null };
  }) => this.http.post<{ data: Enrolment }>('manager/enrolments', e);
  /** From the next date on: classes already held keep the old role. */
  changeRole = (id: number, role: DanceRole | null) =>
    this.http.put<{ data: Enrolment }>(`manager/enrolments/${id}`, { role });
  /** The term's price option the student pays; null for its default. */
  changePlan = (id: number, price_unit: PriceUnit | null) =>
    this.http.put<{ data: Enrolment }>(`manager/enrolments/${id}`, { price_unit });
  changeDates = (id: number, dates: Pick<Enrolment, 'starts_on' | 'ends_on'>) =>
    this.http.put<{ data: Enrolment }>(`manager/enrolments/${id}`, dates);
  /** To another class from its next date on, and in later terms too if asked; past classes stay. */
  move = (id: number, to: EnrolmentMove) =>
    this.http.post<{ data: Enrolment; later_terms: number; emails: SentEmails | null }>(
      `manager/enrolments/${id}/move`,
      to,
    );
  /**
   * Takes the student out from the class's next date. Answers with the
   * enrolment when it was kept (ended) for the classes already held, or
   * nothing when it was deleted. One that is already over is only deleted
   * with `confirm`; without it the API asks (409, see askFirst).
   */
  unenrol = (id: number, options: { withPartner?: boolean; confirm?: boolean } = {}) =>
    this.http.delete<{ data: Enrolment; ended: true } | null>(`manager/enrolments/${id}`, {
      with_partner: options.withPartner,
      confirm: options.confirm,
    });
}
