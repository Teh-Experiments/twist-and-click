import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from '../../core/api-http.service';

/** For managers: deleting what the school keeps about someone who left. */
@Injectable({ providedIn: 'root' })
export class ErasePersonService {
  private readonly http = inject(ApiHttpService);

  /** Only for a deactivated account, and with the manager's own password. */
  erase = (userId: number, current_password: string) =>
    this.http.deleteWithPassword<void>(`manager/users/${userId}/personal-data`, current_password);
}
