import { Injectable, computed, inject, signal } from '@angular/core';
import { boardOf } from '../shared/achievements/badge.utils';
import { Achievements } from './models/achievements.model';
import { NotifyService } from './notify.service';
import { SessionService } from './session.service';
import { ownAnswers } from './own.utils';
import { StudentApiService } from './student-api.service';

/**
 * The logged-in student's badges, shared by the pages that show them (home,
 * progress, profile). Asking the API also works out what they have earned by
 * now, so every page that loads this keeps them up to date.
 */
@Injectable({ providedIn: 'root' })
export class StudentBadgesService {
  private readonly api = inject(StudentApiService);
  private readonly session = inject(SessionService);
  private readonly notify = inject(NotifyService);

  private readonly asking = ownAnswers();

  /** What the API answered, and for whom: another student logging in here starts empty. */
  private readonly answer = signal<{ user: number | undefined; data: Achievements } | null>(null);
  private readonly state = computed(() => {
    const a = this.answer();
    return a && a.user === this.session.user()?.id ? a.data : null;
  });

  /** The school has achievements on. */
  readonly on = computed(() => this.session.school()?.achievements === true);
  /** The student chose not to see them. */
  readonly hidden = computed(() => {
    const s = this.state();
    return !!s && s.enabled && s.hidden;
  });
  /** Their badges, when the school has them on and the student wants to see them. */
  readonly board = computed(() => (this.on() && !this.hidden() ? boardOf(this.state()) : null));

  /** Badges are an extra: if they cannot be loaded, the page goes on without them. */
  async load(): Promise<void> {
    if (!this.on()) return;
    const mine = this.asking();
    try {
      const data = await this.api.achievements();
      if (mine()) this.keep(data);
    } catch {
      if (mine()) this.answer.set(null);
    }
  }

  /** They have been shown their new badges. */
  async seen(): Promise<void> {
    const board = this.board();
    if (!board) return;
    this.keep({ ...board, unseen: [] });
    try {
      await this.api.achievementsSeen();
    } catch {
      // They will simply be shown again next time.
    }
  }

  /** Show a badge first on the profile, or stop showing it first. */
  async togglePin(ref: string): Promise<void> {
    const board = this.board();
    if (!board) return;
    const pinned = board.pinned.includes(ref)
      ? board.pinned.filter((p) => p !== ref)
      : [...board.pinned, ref];
    // On screen at once, so a second pin before the answer adds to this one;
    // the answer then only counts while nothing else has changed them.
    const now = { ...board, pinned };
    this.keep(now);
    let after: Achievements = board;
    try {
      after = await this.api.achievementPreferences({ pinned });
    } catch (err) {
      this.notify.error(err);
    }
    if (this.state() === now) this.keep(after);
  }

  /** Fails when it could not be saved. */
  async setHidden(hidden: boolean): Promise<void> {
    const mine = this.asking();
    const data = await this.api.achievementPreferences({ hidden });
    if (mine()) this.keep(data);
  }

  private keep(data: Achievements): void {
    this.answer.set({ user: this.session.user()?.id, data });
  }
}
