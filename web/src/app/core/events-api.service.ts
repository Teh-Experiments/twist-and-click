import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  EventConflict,
  EventDateInput,
  EventInput,
  EventsList,
  SchoolEvent,
} from './models/event.model';

const MANAGER = 'api/manager/events';

/** School events: what every role reads, and the managers' own list and changes. */
@Injectable({ providedIn: 'root' })
export class EventsApiService {
  private readonly http = inject(HttpClient);

  list = () => firstValueFrom(this.http.get<EventsList>('api/events'));
  get = (id: number) => firstValueFrom(this.http.get<{ data: SchoolEvent }>(`api/events/${id}`));
  /** The reader opened the Events page: the dot on the menu goes away. */
  seen = () => firstValueFrom(this.http.post<{ seen_at: string }>('api/events/seen', {}));
  preferences = (prefs: { calendar: boolean }) =>
    firstValueFrom(this.http.put<{ calendar: boolean }>('api/events/preferences', prefs));

  all = () => firstValueFrom(this.http.get<{ data: SchoolEvent[] }>(MANAGER));
  one = (id: number) => firstValueFrom(this.http.get<{ data: SchoolEvent }>(`${MANAGER}/${id}`));
  create = (event: EventInput) =>
    firstValueFrom(this.http.post<{ data: SchoolEvent; emailed: number }>(MANAGER, event));
  update = (id: number, event: Partial<EventInput>) =>
    firstValueFrom(
      this.http.put<{ data: SchoolEvent; emailed: number }>(`${MANAGER}/${id}`, event),
    );
  remove = (id: number) => firstValueFrom(this.http.delete(`${MANAGER}/${id}`));
  duplicate = (id: number) =>
    firstValueFrom(this.http.post<{ data: SchoolEvent }>(`${MANAGER}/${id}/duplicate`, {}));
  /**
   * Classes and other events in the same room at the same time, and holidays.
   * `id` is the event being edited, which does not run into itself. Nothing is saved.
   */
  conflicts = (
    roomId: number | null,
    dates: Omit<EventDateInput, 'id' | 'note' | 'cancelled'>[],
    id?: number,
  ) =>
    firstValueFrom(
      this.http.post<{ data: EventConflict[] }>(`${MANAGER}/conflicts`, {
        room_id: roomId,
        dates,
        ...(id ? { event_id: id } : {}),
      }),
    );
}
