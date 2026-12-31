import { Injectable, computed, inject } from '@angular/core';
import { BoardApiService } from './board-api.service';
import { BoardContact, BoardPost, NewBoardPost } from './models/board.model';
import { ownAnswers, ownSignal } from './own.utils';
import { SessionService } from './session.service';

/**
 * The board where students look for someone to enrol or practise with, shared
 * by its page, the card on Home and the menu's dot for whoever waits for an answer.
 */
@Injectable({ providedIn: 'root' })
export class BulletinBoardService {
  private readonly api = inject(BoardApiService);
  private readonly session = inject(SessionService);
  private readonly asking = ownAnswers();
  /** How many times the board was asked for, and the oldest question whose answer still counts. */
  private asked = 0;
  private since = 0;

  /** Whether the school has the board. */
  readonly enabled = computed(() => this.session.school()?.bulletin_board ?? false);

  readonly posts = ownSignal<BoardPost[]>([]);
  readonly mine = ownSignal<BoardPost[]>([]);
  readonly contacts = ownSignal<BoardContact[]>([]);
  readonly loaded = ownSignal(false);
  /** What is here is from before a change of theirs, since the board could not be loaded after it. */
  readonly outdated = ownSignal(false);

  /** People interested in their posts who have no answer yet. */
  readonly waiting = computed(() =>
    this.mine().flatMap((p) => p.interested.filter((i) => i.status === 'pending')),
  );

  /** An answer from before another one shown, or from before a change of theirs, would undo it on screen. */
  async refresh(): Promise<void> {
    const mine = this.asking();
    const turn = ++this.asked;
    const board = await this.api.board();
    if (!mine() || turn < this.since) return;
    this.since = turn;
    this.posts.set(board.posts);
    this.mine.set(board.mine);
    this.contacts.set(board.contacts);
    this.loaded.set(true);
    this.outdated.set(false);
  }

  /** For the menu and Home: never fails, and asks nothing where there is no board, which only students have. */
  async refreshQuietly(): Promise<void> {
    if (!this.enabled() || this.session.user()?.role !== 'student') return;
    try {
      await this.refresh();
    } catch {
      // The dot and the card are hints.
    }
  }

  post = (post: NewBoardPost) => this.change(() => this.api.post(post));
  takeDown = (post: BoardPost) => this.change(() => this.api.takeDown(post.id));
  interested = (post: BoardPost) => this.change(() => this.api.interested(post.id));
  notInterested = (post: BoardPost) => this.change(() => this.api.notInterested(post.id));
  answer = (interestId: number, accept: boolean) =>
    this.change(() => this.api.answer(interestId, accept));

  /** Then looks again, also when it was refused: the post may be gone. */
  private async change(action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } finally {
      this.since = this.asked + 1;
      const mine = this.asking();
      try {
        await this.refresh();
      } catch {
        if (mine()) this.outdated.set(true);
      }
    }
  }
}
