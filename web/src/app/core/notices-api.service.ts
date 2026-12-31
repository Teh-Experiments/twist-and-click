import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { NoticesList } from './models/notice.model';

/** What the logged-in person was told in the last month. */
@Injectable({ providedIn: 'root' })
export class NoticesApiService {
  private readonly http = inject(ApiHttpService);

  list = () => this.http.get<NoticesList>('notices');
  /** They opened the list: the dot on the bell goes away. */
  seen = () => this.http.post<{ seen_at: string }>('notices/seen');
}
