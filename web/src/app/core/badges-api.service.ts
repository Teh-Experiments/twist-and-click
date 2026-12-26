import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Tone } from '../shared/ui/tone.utils';
import {
  AchievementFigures,
  Achievements,
  SchoolBadge,
  SchoolBadgeAward,
} from './models/achievements.model';

const BASE = 'api/manager';

/** What a manager fills in for one of the school's own badges. */
export type SchoolBadgeInput = Pick<SchoolBadge, 'name' | 'description' | 'icon' | 'tone'>;

/** One of them as saved, without who has it. */
export type SavedBadge = Omit<SchoolBadge, 'awards_count' | 'awards'>;

export interface SchoolBadgeList {
  figures: AchievementFigures;
  /** The pictures and colours a badge can take. */
  icons: string[];
  tones: Tone[];
  badges: SchoolBadge[];
}

/** Manager endpoints for achievements: a student's badges and the school's own. */
@Injectable({ providedIn: 'root' })
export class BadgesApiService {
  private readonly http = inject(HttpClient);

  /** A student's badges as they see them, even if they chose to hide them. */
  ofStudent = (studentId: number) =>
    firstValueFrom(this.http.get<Achievements>(`${BASE}/students/${studentId}/achievements`));
  list = () => firstValueFrom(this.http.get<SchoolBadgeList>(`${BASE}/badges`));
  /** Everyone who has a badge, latest first (the list only sends the latest). */
  awards = (id: number) =>
    firstValueFrom(this.http.get<{ data: SchoolBadgeAward[] }>(`${BASE}/badges/${id}/awards`));
  create = (badge: SchoolBadgeInput) =>
    firstValueFrom(this.http.post<SavedBadge>(`${BASE}/badges`, badge));
  update = (id: number, badge: SchoolBadgeInput) =>
    firstValueFrom(this.http.put<SavedBadge>(`${BASE}/badges/${id}`, badge));
  remove = (id: number) => firstValueFrom(this.http.delete(`${BASE}/badges/${id}`));
  /** Hand a badge to some students, or to everyone in a class right now. */
  award = (id: number, to: { student_ids?: number[]; class_id?: number; note?: string | null }) =>
    firstValueFrom(this.http.post<{ awarded: number }>(`${BASE}/badges/${id}/awards`, to));
  removeAward = (awardId: number) =>
    firstValueFrom(this.http.delete(`${BASE}/badge-awards/${awardId}`));
}
