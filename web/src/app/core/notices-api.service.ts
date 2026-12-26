import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NoticesList } from './models/notice.model';

/** What the logged-in person was told in the last month. */
@Injectable({ providedIn: 'root' })
export class NoticesApiService {
  private readonly http = inject(HttpClient);

  list = () => firstValueFrom(this.http.get<NoticesList>('api/notices'));
  /** They opened the list: the dot on the bell goes away. */
  seen = () => firstValueFrom(this.http.post<{ seen_at: string }>('api/notices/seen', {}));
}
