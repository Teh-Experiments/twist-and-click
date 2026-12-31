import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import {
  SystemInfo,
  MailAccount,
  ActivityEvent,
  Backup,
  Health,
  OutboxList,
  OutboxStatus,
} from './school.model';

/** The installation: version, database update, email account and outbox, copies, checks and demo data. */
@Injectable({ providedIn: 'root' })
export class SystemApiService {
  private readonly http = inject(ApiHttpService);

  system = () => this.http.get<SystemInfo>('manager/system');
  updateDatabase = () => this.http.post<{ applied: string[] }>('manager/system/update');
  saveMail = (m: MailAccount) => this.http.put<SystemInfo>('manager/system/mail', m);
  sendTestEmail = () => this.http.post<{ sent_to: string }>('manager/system/test-email');
  removeDemoData = (current_password: string) =>
    this.http.deleteWithPassword('manager/system/demo-data', current_password);
  outbox = (status?: OutboxStatus) =>
    this.http.get<OutboxList>('manager/system/outbox', { status });
  retryOutbox = () => this.http.post<{ retried: number }>('manager/system/outbox/retry');
  backups = () => this.http.get<{ data: Backup[] }>('manager/system/backups').then((r) => r.data);
  createBackup = () => this.http.post<{ name: string; data: Backup[] }>('manager/system/backups');
  // Taking, putting back or deleting a copy asks for the manager's own password.
  restoreBackup = (name: string, current_password: string) =>
    this.http.post<{ rows: number; saved_before: string }>(
      `manager/system/backups/${name}/restore`,
      {
        current_password,
      },
    );
  deleteBackup = (name: string, current_password: string) =>
    this.http.deleteWithPassword(`manager/system/backups/${name}`, current_password);
  downloadBackup = (name: string, current_password: string) =>
    this.http.download(`manager/system/backups/${name}/download`, { current_password });
  setUpdateCheck = (enabled: boolean) =>
    this.http.put<{ enabled: boolean }>('manager/system/update-check', { enabled });
  /** Null goes back to the address that comes with the version. */
  setSource = (source_url: string | null) =>
    this.http.put<SystemInfo['source']>('manager/system/source', { source_url });
  health = () => this.http.get<Health>('manager/system/health');
  activity = () =>
    this.http.get<{ data: ActivityEvent[] }>('manager/system/activity').then((r) => r.data);
  diagnostics = () =>
    this.http.get<{ text: string }>('manager/system/diagnostics').then((r) => r.text);
  setHttps = (enabled: boolean) =>
    this.http.put<{ enabled: boolean; in_file: boolean }>('manager/system/https', { enabled });
}
