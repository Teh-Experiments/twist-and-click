import { Injectable, inject } from '@angular/core';
import { ManagerHttpService } from './manager-http.service';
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
  private readonly http = inject(ManagerHttpService);

  system = () => this.http.get<SystemInfo>('system');
  updateDatabase = () => this.http.post<{ applied: string[] }>('system/update', {});
  saveMail = (m: MailAccount) => this.http.put<SystemInfo>('system/mail', m);
  sendTestEmail = () => this.http.post<{ sent_to: string }>('system/test-email', {});
  removeDemoData = (current_password: string) =>
    this.http.delete('system/demo-data', { current_password });
  outbox = (status?: OutboxStatus) =>
    this.http.get<OutboxList>('system/outbox', status ? { status } : undefined);
  retryOutbox = () => this.http.post<{ retried: number }>('system/outbox/retry', {});
  backups = () => this.http.get<{ data: Backup[] }>('system/backups').then((r) => r.data);
  createBackup = () => this.http.post<{ name: string; data: Backup[] }>('system/backups', {});
  // Taking, putting back or deleting a copy asks for the manager's own password.
  restoreBackup = (name: string, current_password: string) =>
    this.http.post<{ rows: number; saved_before: string }>(`system/backups/${name}/restore`, {
      current_password,
    });
  deleteBackup = (name: string, current_password: string) =>
    this.http.delete(`system/backups/${name}`, { current_password });
  downloadBackup = (name: string, current_password: string) =>
    this.http.download(`system/backups/${name}/download`, { current_password });
  setUpdateCheck = (enabled: boolean) =>
    this.http.put<{ enabled: boolean }>('system/update-check', { enabled });
  /** Null goes back to the address that comes with the version. */
  setSource = (source_url: string | null) =>
    this.http.put<SystemInfo['source']>('system/source', { source_url });
  health = () => this.http.get<Health>('system/health');
  activity = () => this.http.get<{ data: ActivityEvent[] }>('system/activity').then((r) => r.data);
  diagnostics = () => this.http.get<{ text: string }>('system/diagnostics').then((r) => r.text);
  setHttps = (enabled: boolean) =>
    this.http.put<{ enabled: boolean; in_file: boolean }>('system/https', { enabled });
}
