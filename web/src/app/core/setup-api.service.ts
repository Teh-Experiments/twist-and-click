import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import {
  ClassLimit,
  TermInput,
  TermPrices,
  PriceOption,
  PriceUnit,
  Discipline,
  Level,
  Room,
  RoomUsage,
  Term,
} from './school.model';

/** What classes are made of: dance styles with their levels, rooms, and terms with their prices. */
@Injectable({ providedIn: 'root' })
export class SetupApiService {
  private readonly http = inject(ApiHttpService);

  disciplines = () => this.http.get<Discipline[]>('manager/disciplines');
  /** Disciplines with their classes and students now, for the School page. */
  disciplineUsage = () => this.http.get<Discipline[]>('manager/disciplines', { usage: true });
  createDiscipline = (d: Partial<Discipline>) =>
    this.http.post<Discipline>('manager/disciplines', d);
  /** Asks first when its students need a role from now on (409, see askFirst); `confirm` goes ahead. */
  updateDiscipline = (id: number, d: Partial<Discipline>, confirm = false) =>
    this.http.put<Discipline>(`manager/disciplines/${id}`, confirm ? { ...d, confirm } : d);
  deleteDiscipline = (id: number) => this.http.delete(`manager/disciplines/${id}`);
  createLevel = (disciplineId: number, name: string) =>
    this.http.post<Level>(`manager/disciplines/${disciplineId}/levels`, { name });
  updateLevel = (id: number, name: string) =>
    this.http.put<Level>(`manager/levels/${id}`, { name });
  deleteLevel = (id: number) => this.http.delete(`manager/levels/${id}`);
  reorderLevels = (disciplineId: number, ids: number[]) =>
    this.http.put<Level[]>(`manager/disciplines/${disciplineId}/levels/order`, { ids });
  rooms = () => this.http.get<Room[]>('manager/rooms');
  /** Rooms with their weekly classes, hours and fullest class. */
  roomUsage = () => this.http.get<RoomUsage[]>('manager/rooms', { usage: true });
  createRoom = (r: Partial<Room>) => this.http.post<Room>('manager/rooms', r);
  updateRoom = (id: number, r: Partial<Room>) => this.http.put<Room>(`manager/rooms/${id}`, r);
  deleteRoom = (id: number) => this.http.delete(`manager/rooms/${id}`);
  terms = () => this.http.get<Term[]>('manager/terms');
  createTerm = (t: TermInput) => this.http.post<Term>('manager/terms', t);
  /** `confirm` accepts what goes with the dates left outside (else a 409); the same to delete. */
  updateTerm = (id: number, t: TermInput & { confirm?: boolean }) =>
    this.http.put<Term>(`manager/terms/${id}`, t);
  deleteTerm = (id: number, confirm = false) =>
    this.http.delete(`manager/terms/${id}`, { confirm });
  /** How many students each class takes in a term; without one, what a new term starts with. */
  classLimits = (term_id?: number) =>
    this.http.get<{ data: ClassLimit[] }>('manager/class-limits', { term_id });
  termPrices = (id: number) => this.http.get<TermPrices>(`manager/terms/${id}/prices`);
  /** `confirm` accepts moving the students who paid in a way no longer offered (else a 409). */
  saveTermPrices = (
    id: number,
    body: {
      options: PriceOption[];
      price_unit: PriceUnit | null;
      classes: {
        dance_class_id: number;
        prices: { price_unit: PriceUnit; price: number | null }[];
      }[];
      bundles?: {
        name: string;
        classes: number;
        prices: { price_unit: PriceUnit; price: number | null }[];
      }[];
      confirm?: boolean;
    },
  ) => this.http.put<TermPrices>(`manager/terms/${id}/prices`, body);
}
