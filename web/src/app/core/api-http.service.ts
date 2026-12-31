import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** What goes after the "?". What is undefined or false is left out: the API takes it as no. */
export type Query = Record<string, string | number | boolean | undefined>;

/** Calls to the API: a path after "api/", and a promise of its answer. */
@Injectable({ providedIn: 'root' })
export class ApiHttpService {
  private readonly http = inject(HttpClient);
  /** The last change on its way to each address, and what it says. */
  private readonly changing = new Map<string, { says: string; answer: Promise<unknown> }>();

  get<T>(path: string, query: Query = {}): Promise<T> {
    return firstValueFrom(this.http.get<T>(`api/${path}`, { params: params(query) }));
  }
  post<T>(path: string, body: unknown = {}): Promise<T> {
    return this.change<T>('POST', path, { body });
  }
  put<T>(path: string, body: unknown = {}): Promise<T> {
    return this.change<T>('PUT', path, { body });
  }
  patch<T>(path: string, body: unknown): Promise<T> {
    return this.change<T>('PATCH', path, { body });
  }
  delete<T = unknown>(path: string, query: Query = {}): Promise<T> {
    return this.change<T>('DELETE', path, { params: params(query) });
  }
  /** Deletes what the API asks a password for, which never goes in an address. */
  deleteWithPassword<T = unknown>(path: string, current_password: string): Promise<T> {
    return this.change<T>('DELETE', path, { body: { current_password } });
  }

  /**
   * Sends a change. While it is on its way, the very same one again is a
   * second press, and gets the first one's answer instead of being done twice.
   */
  private change<T>(
    method: string,
    path: string,
    what: { body?: unknown; params?: Record<string, string> },
  ): Promise<T> {
    const send = () => firstValueFrom(this.http.request<T>(method, `api/${path}`, what));
    // Two files can't be told apart like this: they would all say the same.
    if (what.body instanceof FormData) return send();
    const says = JSON.stringify([method, what]);
    const last = this.changing.get(path);
    if (last?.says === says) return last.answer as Promise<T>;
    const answer = send();
    const done = () => {
      if (this.changing.get(path)?.answer === answer) this.changing.delete(path);
    };
    this.changing.set(path, { says, answer });
    answer.then(done, done);
    return answer;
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
