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
  /** How many times the board was asked for. */
  private asked = 0;

  /** Whether the school has the board. */
  readonly enabled = computed(() => !!this.session.school()?.bulletin_board);

  readonly posts = ownSignal<BoardPost[]>([]);
  readonly mine = ownSignal<BoardPost[]>([]);
  readonly contacts = ownSignal<BoardContact[]>([]);
  readonly loaded = ownSignal(false);

  /** People interested in their posts who have no answer yet. */
  readonly waiting = computed(() =>
    this.mine().flatMap((p) => p.interested.filter((i) => i.status === 'pending')),
  );

  /** Only the last answer counts: one from before a change of theirs would undo it on screen. */
  async refresh(): Promise<void> {
    const mine = this.asking();
    const turn = ++this.asked;
    const board = await this.api.board();
    if (!mine() || turn !== this.asked) return;
    this.posts.set(board.posts);
    this.mine.set(board.mine);
    this.contacts.set(board.contacts);
    this.loaded.set(true);
  }

  /** For the menu and Home: never fails, and asks nothing where there is no board. */
  async refreshQuietly(): Promise<void> {
    if (!this.enabled()) return;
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
      await this.refreshQuietly();
    }
  }
}
