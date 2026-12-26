import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

const BASE = 'api/manager';

/** Calls to the managers' part of the API, each as a promise of its answer. */
@Injectable({ providedIn: 'root' })
export class ManagerHttpService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, params?: Record<string, string>): Promise<T> {
    return firstValueFrom(this.http.get<T>(`${BASE}/${path}`, { params }));
  }
  post<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(`${BASE}/${path}`, body));
  }
  put<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(`${BASE}/${path}`, body));
  }
  patch<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.patch<T>(`${BASE}/${path}`, body));
  }
  /** A body goes with it when the server asks for the manager's password. */
  delete<T = unknown>(path: string, body?: unknown): Promise<T> {
    return firstValueFrom(this.http.delete<T>(`${BASE}/${path}`, { body }));
  }
  /** A file the server only gives for what $body says. A refusal comes back as JSON, as for any other call. */
  async download(path: string, body: unknown): Promise<Blob> {
    try {
      return await firstValueFrom(
        this.http.post(`${BASE}/${path}`, body, { responseType: 'blob' }),
      );
    } catch (err) {
      if (!(err instanceof HttpErrorResponse) || !(err.error instanceof Blob)) throw err;
      const error: unknown = await err.error
        .text()
        .then(JSON.parse)
        .catch(() => null);
      throw new HttpErrorResponse({ error, status: err.status, statusText: err.statusText });
    }
  }
}
