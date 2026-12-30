import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { Tone } from '../shared/ui/tone.utils';
import {
  AchievementFigures,
  Achievements,
  SchoolBadge,
  SchoolBadgeAward,
} from './models/achievements.model';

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
  private readonly http = inject(ApiHttpService);

  /** A student's badges as they see them, even if they chose to hide them. */
  ofStudent = (studentId: number) =>
    this.http.get<Achievements>(`manager/students/${studentId}/achievements`);
  list = () => this.http.get<SchoolBadgeList>(`manager/badges`);
  /** Everyone who has a badge, latest first (the list only sends the latest). */
  awards = (id: number) =>
    this.http.get<{ data: SchoolBadgeAward[] }>(`manager/badges/${id}/awards`);
  create = (badge: SchoolBadgeInput) => this.http.post<SavedBadge>(`manager/badges`, badge);
  update = (id: number, badge: SchoolBadgeInput) =>
    this.http.put<SavedBadge>(`manager/badges/${id}`, badge);
  remove = (id: number) => this.http.delete(`manager/badges/${id}`);
  /** Hand a badge to some students, or to everyone in a class right now. */
  award = (id: number, to: { student_ids?: number[]; class_id?: number; note?: string | null }) =>
    this.http.post<{ awarded: number }>(`manager/badges/${id}/awards`, to);
  removeAward = (awardId: number) => this.http.delete(`manager/badge-awards/${awardId}`);
}
