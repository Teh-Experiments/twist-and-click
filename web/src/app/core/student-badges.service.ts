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
  /** The badges shown first as just chosen, until the API has answered. */
  private readonly pins = signal<{ user: number | undefined; pinned: string[] } | null>(null);
  private readonly state = computed(() => {
    const a = this.answer();
    const pins = this.pins();
    const me = this.session.user()?.id;
    if (!a || a.user !== me) return null;
    return pins && pins.user === me ? { ...a.data, pinned: pins.pinned } : a.data;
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
    // On screen at once, so a second pin before the answer adds to this one.
    const pins = { user: this.session.user()?.id, pinned };
    this.pins.set(pins);
    try {
      await this.prefer({ pinned });
    } catch (err) {
      this.notify.error(err);
    }
    if (this.pins() === pins) this.pins.set(null);
  }

  /** Fails when it could not be saved. */
  async setHidden(hidden: boolean): Promise<void> {
    await this.prefer({ hidden });
  }

  private async prefer(prefs: { pinned?: string[]; hidden?: boolean }): Promise<void> {
    const mine = this.asking();
    const data = await this.api.achievementPreferences(prefs);
    if (mine()) this.keep(data);
  }

  private keep(data: Achievements): void {
    this.answer.set({ user: this.session.user()?.id, data });
  }
}
