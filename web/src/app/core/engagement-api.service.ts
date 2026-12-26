import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  Challenge,
  ChallengeInput,
  DriftingList,
  PauseInput,
  StudentPause,
} from './models/engagement.model';

const BASE = 'api/manager';

/** Manager endpoints for keeping students dancing: drifting away, renewal reminders, pauses, challenges. */
@Injectable({ providedIn: 'root' })
export class EngagementApiService {
  private readonly http = inject(HttpClient);

  drifting = () => firstValueFrom(this.http.get<DriftingList>(`${BASE}/students/drifting`));
  /** A manager got in touch (or takes it back): off the list for 30 days. */
  reachedOut = (studentId: number, done: boolean) =>
    firstValueFrom(
      this.http.put<{ reached_out_at: string | null }>(
        `${BASE}/students/${studentId}/reached-out`,
        { done },
      ),
    );

  /**
   * Emails students a reminder to sign up for a term, with an optional note.
   * Up to 100 at once; those not active or already in a class of it are skipped.
   */
  remindToRenew = (termId: number, ids: number[], note: string | null) =>
    firstValueFrom(
      this.http.post<{ sent: number; skipped: number }>(`${BASE}/students/reminders`, {
        term_id: termId,
        ids,
        note,
      }),
    );

  addPause = (studentId: number, pause: PauseInput) =>
    firstValueFrom(
      this.http.post<{ data: StudentPause }>(`${BASE}/students/${studentId}/pauses`, pause),
    );
  updatePause = (id: number, pause: PauseInput) =>
    firstValueFrom(this.http.put<{ data: StudentPause }>(`${BASE}/pauses/${id}`, pause));
  removePause = (id: number) => firstValueFrom(this.http.delete(`${BASE}/pauses/${id}`));

  challenges = () => firstValueFrom(this.http.get<{ data: Challenge[] }>(`${BASE}/challenges`));
  createChallenge = (c: ChallengeInput) =>
    firstValueFrom(this.http.post<{ data: Challenge }>(`${BASE}/challenges`, c));
  updateChallenge = (id: number, c: ChallengeInput) =>
    firstValueFrom(this.http.put<{ data: Challenge }>(`${BASE}/challenges/${id}`, c));
  removeChallenge = (id: number) => firstValueFrom(this.http.delete(`${BASE}/challenges/${id}`));
}
