import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import {
  Challenge,
  ChallengeInput,
  DriftingList,
  PauseInput,
  StudentPause,
} from './models/engagement.model';

/** Manager endpoints for keeping students dancing: drifting away, renewal reminders, pauses, challenges. */
@Injectable({ providedIn: 'root' })
export class EngagementApiService {
  private readonly http = inject(ApiHttpService);

  drifting = () => this.http.get<DriftingList>(`manager/students/drifting`);
  /** A manager got in touch (or takes it back): off the list for 30 days. */
  reachedOut = (studentId: number, done: boolean) =>
    this.http.put<{ reached_out_at: string | null }>(`manager/students/${studentId}/reached-out`, {
      done,
    });

  /**
   * Emails students a reminder to sign up for a term, with an optional note.
   * Up to 100 at once; those not active or already in a class of it are skipped.
   */
  remindToRenew = (termId: number, ids: number[], note: string | null) =>
    this.http.post<{ sent: number; skipped: number }>(`manager/students/reminders`, {
      term_id: termId,
      ids,
      note,
    });

  addPause = (studentId: number, pause: PauseInput) =>
    this.http.post<{ data: StudentPause }>(`manager/students/${studentId}/pauses`, pause);
  updatePause = (id: number, pause: PauseInput) =>
    this.http.put<{ data: StudentPause }>(`manager/pauses/${id}`, pause);
  removePause = (id: number) => this.http.delete(`manager/pauses/${id}`);

  challenges = () => this.http.get<{ data: Challenge[] }>(`manager/challenges`);
  createChallenge = (c: ChallengeInput) =>
    this.http.post<{ data: Challenge }>(`manager/challenges`, c);
  updateChallenge = (id: number, c: ChallengeInput) =>
    this.http.put<{ data: Challenge }>(`manager/challenges/${id}`, c);
  removeChallenge = (id: number) => this.http.delete(`manager/challenges/${id}`);
}
