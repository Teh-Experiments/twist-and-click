import { Injectable, inject } from '@angular/core';
import { ManagerHttpService } from './manager-http.service';
import { SchoolSettings } from './school.model';

/** The school's settings: its name, rules, colours and what is switched on. */
@Injectable({ providedIn: 'root' })
export class SettingsApiService {
  private readonly http = inject(ManagerHttpService);

  settings = () => this.http.get<SchoolSettings>('settings');
  /** Changes only what is sent. */
  saveSettings = (s: Partial<SchoolSettings>) => this.http.put<SchoolSettings>('settings', s);
}
