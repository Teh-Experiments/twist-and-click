import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BoardOptions, BoardPost, NewBoardPost, BulletinBoard } from './models/board.model';

/** The bulletin board, for students. */
@Injectable({ providedIn: 'root' })
export class BoardApiService {
  private readonly http = inject(HttpClient);

  board = () => firstValueFrom(this.http.get<BulletinBoard>('api/student/board'));
  /** The classes and styles a post can be about. */
  options = () => firstValueFrom(this.http.get<BoardOptions>('api/student/board/options'));
  post = (post: NewBoardPost) =>
    firstValueFrom(this.http.post<{ data: BoardPost }>('api/student/board', post));
  takeDown = (id: number) => firstValueFrom(this.http.delete<void>(`api/student/board/${id}`));
  /** They would like to be in touch with whoever posted, who is asked. */
  interested = (id: number) =>
    firstValueFrom(this.http.put<void>(`api/student/board/${id}/interest`, {}));
  notInterested = (id: number) =>
    firstValueFrom(this.http.delete<void>(`api/student/board/${id}/interest`));
  /** To someone interested in their post. A yes gives that person their email address. */
  answer = (interestId: number, accept: boolean) =>
    firstValueFrom(
      this.http.put<{ data: BoardPost }>(`api/student/board/interests/${interestId}`, { accept }),
    );
}
