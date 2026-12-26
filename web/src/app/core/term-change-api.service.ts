import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RenewalPreview, RenewalResult, SkippedEnrolment } from './models/enrolments.model';
import { TermChange } from './models/term-change.model';

const BASE = 'api/manager/term-change';

/**
 * From one term to the next: the guide (who goes on, and enrolling them), and
 * copying the enrolments of any other term.
 */
@Injectable({ providedIn: 'root' })
export class TermChangeApiService {
  private readonly http = inject(HttpClient);

  /** Of the term to close now. */
  load = () => firstValueFrom(this.http.get<TermChange>(BASE));
  /** Marks whether a student goes on; null takes the mark back. */
  mark = (termId: number, studentId: number, goingOn: boolean | null) =>
    firstValueFrom(
      this.http.put<{ going_on: boolean | null }>(`${BASE}/${termId}/students/${studentId}`, {
        going_on: goingOn,
      }),
    );
  /** Enrols in the next term everyone marked as going on who is not in it yet. */
  enrol = (termId: number) =>
    firstValueFrom(
      this.http.post<{ students: number; enrolments: number; skipped: SkippedEnrolment[] }>(
        `${BASE}/${termId}/enrol`,
        {},
      ),
    );

  /** Whose enrolments would be copied from another term. */
  renewable = (termId: number, fromTermId: number) =>
    firstValueFrom(
      this.http.get<RenewalPreview>(`api/manager/terms/${termId}/renewable`, {
        params: { from_term_id: fromTermId },
      }),
    );
  renew = (termId: number, body: { from_term_id: number; student_ids: number[] }) =>
    firstValueFrom(this.http.post<RenewalResult>(`api/manager/terms/${termId}/renew`, body));
}
