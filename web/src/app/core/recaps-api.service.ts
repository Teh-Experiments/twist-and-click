import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Recap, RecapsList } from './models/recap.model';

/** Class recaps: the list each person may see, adding a video in pieces, the notes, and their changes. */
@Injectable({ providedIn: 'root' })
export class RecapsApiService {
  private readonly http = inject(HttpClient);

  list = () => firstValueFrom(this.http.get<RecapsList>('api/recaps'));
  /** The student opened the Recaps page: the dot on the menu goes away. */
  seen = () => firstValueFrom(this.http.post<{ seen_at: string }>('api/recaps/seen', {}));

  /** Starts adding a video of this many bytes to a class date. */
  start = (sessionId: number, size: number, note: string | null) =>
    firstValueFrom(
      this.http.post<{ id: number; received: number }>(`api/sessions/${sessionId}/recap`, {
        size,
        note,
      }),
    );
  /** Sends the bytes from `at` on; answers how many the server has, where the next piece starts. */
  piece = (id: number, at: number, bytes: Blob) =>
    firstValueFrom(
      this.http.put<{ received: number }>(`api/recaps/${id}/pieces`, bytes, {
        params: { at },
        headers: { 'Content-Type': 'application/octet-stream' },
      }),
    );
  /** Every byte is in: checks the video and shows it to the class. */
  finish = (id: number, poster: string | null) =>
    firstValueFrom(this.http.post<{ data: Recap }>(`api/recaps/${id}/finish`, { poster }));

  /** Writes the notes of a class date, null to delete them. `was` is what they said before: refused when that changed. */
  setNote = (sessionId: number, note: string | null, was: string | null) =>
    firstValueFrom(
      this.http.put<{ data: Recap | null }>(`api/sessions/${sessionId}/note`, { note, was }),
    );
  /** The notes stay. For an upload that was stopped, throws it away. */
  remove = (id: number) => firstValueFrom(this.http.delete(`api/recaps/${id}`));
}
