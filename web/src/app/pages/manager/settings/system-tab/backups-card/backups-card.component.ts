import { Component, inject } from '@angular/core';
import { LanguageService } from '../../../../../core/language.service';
import { NotifyService } from '../../../../../core/notify.service';
import { SchoolClockService } from '../../../../../core/school-clock.service';
import { SystemApiService } from '../../../../../core/system-api.service';
import { Backup } from '../../../../../core/school.model';
import { formatBytes } from '../../../../../shared/bytes.utils';
import { formatInstant, relativeFrom } from '../../../../../shared/dates.utils';
import { DialogService } from '../../../../../shared/dialog.service';
import { UI } from '../../../../../shared/ui.imports';
import { loader } from '../../../../../shared/loader.utils';
import { actionRunner } from '../../../../../shared/action-runner.utils';
import { withPassword } from '../../../../../shared/password-prompt.utils';
import { saveFile } from '../../../../../shared/save-file.utils';

/**
 * Settings > System: copies of the database. One is saved every day and
 * before every update; a manager can make one, download it, or put its data
 * back (after a bad update, for example), each with their password. A week
 * of daily copies is kept, the last five of the others, and the one from
 * before the last update.
 */
@Component({
  selector: 'app-backups-card',
  imports: [UI],
  templateUrl: './backups-card.component.html',
  styleUrl: './backups-card.component.scss',
})
export class BackupsCardComponent {
  private readonly api = inject(SystemApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);

  protected readonly backups = loader(
    () => true,
    () => this.api.backups(),
  );
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;

  async create(): Promise<void> {
    await this.action.run(async () => {
      this.backups.value.set((await this.api.createBackup()).data);
      this.notify.success('settings.backups.created');
    });
  }

  /** The whole school's data in one file: the password first, then the browser saves it. */
  async download(b: Backup): Promise<void> {
    await withPassword(
      this.dialogs,
      {
        title: 'settings.backups.downloadTitle',
        hint: 'settings.backups.downloadHint',
        submitLabel: 'settings.backups.download',
      },
      async (password) => saveFile(await this.api.downloadBackup(b.name, password), b.name),
    );
  }

  async restore(b: Backup): Promise<void> {
    const done = await withPassword(
      this.dialogs,
      {
        title: 'settings.backups.restoreTitle',
        hint: 'settings.backups.restoreMessage',
        submitLabel: 'settings.backups.restore',
        danger: true,
      },
      (password) => this.api.restoreBackup(b.name, password),
    );
    // Everything on screen may have changed: start again with the restored data.
    if (done) location.reload();
  }

  async remove(b: Backup): Promise<void> {
    const done = await withPassword(
      this.dialogs,
      {
        title: 'settings.backups.deleteTitle',
        hint: 'settings.backups.deleteHint',
        submitLabel: 'common.delete',
        danger: true,
      },
      (password) => this.api.deleteBackup(b.name, password),
    );
    if (done) this.backups.value.update((list) => (list ?? []).filter((x) => x.name !== b.name));
  }

  /** Its day and time in the school: what tells it from the others. */
  protected when(iso: string): string {
    return formatInstant(iso, this.language.current(), this.clock.timezone(), {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  protected ago(iso: string): string {
    return relativeFrom(iso, this.language.current());
  }

  protected size(bytes: number): string {
    return formatBytes(bytes, this.language.current());
  }
}
