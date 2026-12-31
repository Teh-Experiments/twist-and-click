import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { RenewalPreview, RenewalResult, SkippedEnrolment } from './models/enrolments.model';
import { TermChange } from './models/term-change.model';

/**
 * From one term to the next: the guide (who goes on, and enrolling them), and
 * copying the enrolments of any other term.
 */
@Injectable({ providedIn: 'root' })
export class TermChangeApiService {
  private readonly http = inject(ApiHttpService);

  /** Of the term to close now. */
  load = () => this.http.get<TermChange>('manager/term-change');
  /** Marks whether a student goes on; null takes the mark back. */
  mark = (termId: number, studentId: number, goingOn: boolean | null) =>
    this.http.put<{ going_on: boolean | null }>(
      `manager/term-change/${termId}/students/${studentId}`,
      {
        going_on: goingOn,
      },
    );
  /** Enrols in the next term everyone marked as going on who is not in it yet. */
  enrol = (termId: number) =>
    this.http.post<{ students: number; enrolments: number; skipped: SkippedEnrolment[] }>(
      `manager/term-change/${termId}/enrol`,
    );

  /** Whose enrolments would be copied from another term. */
  renewable = (termId: number, fromTermId: number) =>
    this.http.get<RenewalPreview>(`manager/terms/${termId}/renewable`, {
      from_term_id: fromTermId,
    });
  renew = (termId: number, body: { from_term_id: number; student_ids: number[] }) =>
    this.http.post<RenewalResult>(`manager/terms/${termId}/renew`, body);
}
