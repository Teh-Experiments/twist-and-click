import { Injectable, inject } from '@angular/core';
import { ManagerHttpService } from './manager-http.service';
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
  private readonly http = inject(ManagerHttpService);

  disciplines = () => this.http.get<Discipline[]>('disciplines');
  /** Disciplines with their classes and students now, for the School page. */
  disciplineUsage = () => this.http.get<Discipline[]>('disciplines?usage=1');
  createDiscipline = (d: Partial<Discipline>) => this.http.post<Discipline>('disciplines', d);
  /** Asks first when its students need a role from now on (409, see askFirst); `confirm` goes ahead. */
  updateDiscipline = (id: number, d: Partial<Discipline>, confirm = false) =>
    this.http.put<Discipline>(`disciplines/${id}`, confirm ? { ...d, confirm } : d);
  deleteDiscipline = (id: number) => this.http.delete(`disciplines/${id}`);
  createLevel = (disciplineId: number, name: string) =>
    this.http.post<Level>(`disciplines/${disciplineId}/levels`, { name });
  updateLevel = (id: number, name: string) => this.http.put<Level>(`levels/${id}`, { name });
  deleteLevel = (id: number) => this.http.delete(`levels/${id}`);
  reorderLevels = (disciplineId: number, ids: number[]) =>
    this.http.put<Level[]>(`disciplines/${disciplineId}/levels/order`, { ids });
  rooms = () => this.http.get<Room[]>('rooms');
  /** Rooms with their weekly classes, hours and fullest class. */
  roomUsage = () => this.http.get<RoomUsage[]>('rooms?usage=1');
  createRoom = (r: Partial<Room>) => this.http.post<Room>('rooms', r);
  updateRoom = (id: number, r: Partial<Room>) => this.http.put<Room>(`rooms/${id}`, r);
  deleteRoom = (id: number) => this.http.delete(`rooms/${id}`);
  terms = () => this.http.get<Term[]>('terms');
  createTerm = (t: TermInput) => this.http.post<Term>('terms', t);
  /** `confirm` accepts what goes with the dates left outside (else a 409); the same to delete. */
  updateTerm = (id: number, t: TermInput & { confirm?: boolean }) =>
    this.http.put<Term>(`terms/${id}`, t);
  deleteTerm = (id: number, ok = false) => this.http.delete(`terms/${id}${ok ? '?confirm=1' : ''}`);
  /** How many students each class takes in a term; without one, what a new term starts with. */
  classLimits = (term?: number) =>
    this.http.get<{ data: ClassLimit[] }>(`class-limits${term ? `?term_id=${term}` : ''}`);
  termPrices = (id: number) => this.http.get<TermPrices>(`terms/${id}/prices`);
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
  ) => this.http.put<TermPrices>(`terms/${id}/prices`, body);
}
