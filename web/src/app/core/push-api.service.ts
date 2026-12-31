import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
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
  private readonly http = inject(ApiHttpService);

  status = () => this.http.get<PushStatus>('push');
  addDevice = (address: PushAddress) =>
    this.http.post<{ data: PushDevice }>('push/devices', address);
  removeDevice = (id: number) => this.http.delete(`push/devices/${id}`);
  choose = (group: NoticeGroup, ways: NoticeWays) =>
    this.http.put<{ choices: NoticeChoice[] }>('push/choices', { group, ...ways });
  /** One to each of their devices now; "sent" is how many took it. */
  test = () => this.http.post<{ sent: number }>('push/test');
}
