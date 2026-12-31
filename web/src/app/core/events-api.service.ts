import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import {
  EventConflict,
  EventDateInput,
  EventInput,
  EventsList,
  SchoolEvent,
} from './models/event.model';

/** School events: what every role reads, and the managers' own list and changes. */
@Injectable({ providedIn: 'root' })
export class EventsApiService {
  private readonly http = inject(ApiHttpService);

  list = () => this.http.get<EventsList>('events');
  get = (id: number) => this.http.get<{ data: SchoolEvent }>(`events/${id}`);
  /** The reader opened the Events page: the dot on the menu goes away. */
  seen = () => this.http.post<{ seen_at: string }>('events/seen');
  preferences = (prefs: { calendar: boolean }) =>
    this.http.put<{ calendar: boolean }>('events/preferences', prefs);

  all = () => this.http.get<{ data: SchoolEvent[] }>('manager/events');
  one = (id: number) => this.http.get<{ data: SchoolEvent }>(`manager/events/${id}`);
  create = (event: EventInput) =>
    this.http.post<{ data: SchoolEvent; emailed: number }>('manager/events', event);
  update = (id: number, event: Partial<EventInput>) =>
    this.http.put<{ data: SchoolEvent; emailed: number }>(`manager/events/${id}`, event);
  remove = (id: number) => this.http.delete(`manager/events/${id}`);
  duplicate = (id: number) =>
    this.http.post<{ data: SchoolEvent }>(`manager/events/${id}/duplicate`);
  /**
   * Classes and other events in the same room at the same time, and holidays.
   * `id` is the event being edited, which does not run into itself. Nothing is saved.
   */
  conflicts = (
    roomId: number | null,
    dates: Omit<EventDateInput, 'id' | 'note' | 'cancelled'>[],
    id?: number,
  ) =>
    this.http.post<{ data: EventConflict[] }>(`manager/events/conflicts`, {
      room_id: roomId,
      dates,
      ...(id ? { event_id: id } : {}),
    });
}
