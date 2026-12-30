import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { SchoolSettings } from './school.model';

/** The school's settings: its name, rules, colours and what is switched on. */
@Injectable({ providedIn: 'root' })
export class SettingsApiService {
  private readonly http = inject(ApiHttpService);

  get = () => this.http.get<SchoolSettings>('manager/settings');
  /** Changes only what is sent. */
  save = (s: Partial<SchoolSettings>) => this.http.put<SchoolSettings>('manager/settings', s);
}
