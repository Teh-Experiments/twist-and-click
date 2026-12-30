import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from '../../core/api-http.service';

/** For managers: turning off the two-step login of a student or teacher. */
@Injectable({ providedIn: 'root' })
export class TwoFactorOffService {
  private readonly http = inject(ApiHttpService);

  turnOff = (userId: number) => this.http.delete(`manager/users/${userId}/two-factor`);
}
