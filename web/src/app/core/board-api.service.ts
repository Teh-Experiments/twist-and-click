import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { BoardOptions, BoardPost, NewBoardPost, BulletinBoard } from './models/board.model';

/** The bulletin board, for students. */
@Injectable({ providedIn: 'root' })
export class BoardApiService {
  private readonly http = inject(ApiHttpService);

  board = () => this.http.get<BulletinBoard>('student/board');
  /** The classes and styles a post can be about. */
  options = () => this.http.get<BoardOptions>('student/board/options');
  post = (post: NewBoardPost) => this.http.post<{ data: BoardPost }>('student/board', post);
  takeDown = (id: number) => this.http.delete<void>(`student/board/${id}`);
  /** They would like to be in touch with whoever posted, who is asked. */
  interested = (id: number) => this.http.put<void>(`student/board/${id}/interest`);
  notInterested = (id: number) => this.http.delete<void>(`student/board/${id}/interest`);
  /** To someone interested in their post. A yes gives that person their email address. */
  answer = (interestId: number, accept: boolean) =>
    this.http.put<{ data: BoardPost }>(`student/board/interests/${interestId}`, { accept });
}
