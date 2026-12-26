import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** For managers: deleting what the school keeps about someone who left. */
@Injectable({ providedIn: 'root' })
export class ErasePersonService {
  private readonly http = inject(HttpClient);

  /** Only for a deactivated account, and with the manager's own password. */
  erase = (userId: number, current_password: string) =>
    firstValueFrom(
      this.http.delete<void>(`api/manager/users/${userId}/personal-data`, {
        body: { current_password },
      }),
    );
}
