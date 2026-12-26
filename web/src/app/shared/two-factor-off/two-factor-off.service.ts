import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** For managers: turning off the two-step login of a student or teacher. */
@Injectable({ providedIn: 'root' })
export class TwoFactorOffService {
  private readonly http = inject(HttpClient);

  turnOff = (userId: number) =>
    firstValueFrom(this.http.delete(`api/manager/users/${userId}/two-factor`));
}
