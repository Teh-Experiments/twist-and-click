import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  NoticeChoice,
  NoticeGroup,
  NoticeWays,
  PushAddress,
  PushDevice,
  PushStatus,
} from './models/push.model';

/** The logged-in person's notifications: their devices, and what for. */
@Injectable({ providedIn: 'root' })
export class PushApiService {
  private readonly http = inject(HttpClient);

  status = () => firstValueFrom(this.http.get<PushStatus>('api/push'));
  addDevice = (address: PushAddress) =>
    firstValueFrom(this.http.post<{ data: PushDevice }>('api/push/devices', address));
  removeDevice = (id: number) => firstValueFrom(this.http.delete(`api/push/devices/${id}`));
  choose = (group: NoticeGroup, ways: NoticeWays) =>
    firstValueFrom(
      this.http.put<{ choices: NoticeChoice[] }>('api/push/choices', { group, ...ways }),
    );
  /** One to each of their devices now; "sent" is how many took it. */
  test = () => firstValueFrom(this.http.post<{ sent: number }>('api/push/test', {}));
}
