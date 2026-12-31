import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** What goes after the "?". What is undefined or false is left out: the API takes it as no. */
export type Query = Record<string, string | number | boolean | undefined>;

/** Calls to the API: a path after "api/", and a promise of its answer. */
@Injectable({ providedIn: 'root' })
export class ApiHttpService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, query: Query = {}): Promise<T> {
    return firstValueFrom(this.http.get<T>(`api/${path}`, { params: params(query) }));
  }
  post<T>(path: string, body: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>(`api/${path}`, body));
  }
  put<T>(path: string, body: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.put<T>(`api/${path}`, body));
  }
  patch<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.patch<T>(`api/${path}`, body));
  }
  delete<T = unknown>(path: string, query: Query = {}): Promise<T> {
    return firstValueFrom(this.http.delete<T>(`api/${path}`, { params: params(query) }));
  }
  /** Deletes what the API asks a password for, which never goes in an address. */
  deleteWithPassword<T = unknown>(path: string, current_password: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(`api/${path}`, { body: { current_password } }));
  }
  /** A file the server only gives for what `body` says. A refusal comes back as JSON, as for any other call. */
  async download(path: string, body: unknown): Promise<Blob> {
    try {
      return await firstValueFrom(this.http.post(`api/${path}`, body, { responseType: 'blob' }));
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

function params(query: Query): Record<string, string> {
  return Object.fromEntries(
    Object.entries(query)
      .filter(([, value]) => value !== undefined && value !== false)
      .map(([key, value]) => [key, value === true ? '1' : String(value)]),
  );
}
