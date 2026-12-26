import { Component, inject, input, output, signal } from '@angular/core';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SystemApiService } from '../../../../core/system-api.service';
import { SystemInfo } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { SavedSwitchComponent } from '../../../../shared/forms/saved-switch/saved-switch.component';
import { UI } from '../../../../shared/ui.imports';
import { ActivityCardComponent } from './activity-card/activity-card.component';
import { BackupsCardComponent } from './backups-card/backups-card.component';
import { HealthCardComponent } from './health-card/health-card.component';
import { HttpsCardComponent } from './https-card/https-card.component';
import { SourceCardComponent } from './source-card/source-card.component';

/**
 * Settings > System: the version and guides, whether the scheduled task
 * runs, removing the demo data, "Force HTTPS", where the
 * source code is and copies of the database.
 */
@Component({
  selector: 'app-system-tab',
  imports: [
    UI,
    SavedSwitchComponent,
    ActivityCardComponent,
    BackupsCardComponent,
    HealthCardComponent,
    HttpsCardComponent,
    SourceCardComponent,
  ],
  templateUrl: './system-tab.component.html',
  styleUrl: './system-tab.component.scss',
})
export class SystemTabComponent {
  private readonly api = inject(SystemApiService);
  private readonly notify = inject(NotifyService);
  protected readonly session = inject(SessionService);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);

  readonly system = input.required<SystemInfo>();
  /**
   * Whether the tab is the one on screen. The health and the activity are asked
   * for each time it opens: they may have changed in another tab meanwhile.
   */
  readonly open = input(true);
  /** The system after a change (the demo data removed). */
  readonly changed = output<SystemInfo>();

  protected readonly removing = signal(false);

  /** The guides ship with the release, next to the app, in every language. */
  protected guide(name: 'manager' | 'install'): string {
    return `guides/${this.language.current()}/${name}.html`;
  }

  protected readonly saveUpdateCheck = async (enabled: boolean) => {
    await this.api.setUpdateCheck(enabled);
    this.changed.emit(await this.api.system());
  };

  protected httpsChanged(enabled: boolean): void {
    const sys = this.system();
    this.changed.emit({ ...sys, https: { ...sys.https, enabled } });
  }

  async removeDemo(): Promise<void> {
    const ok = await confirm(this.dialogs, {
      title: 'settings.system.removeDemoTitle',
      message: 'settings.system.removeDemoMessage',
      confirm: 'settings.system.removeDemo',
      tone: 'danger',
    });
    if (!ok) return;
    this.removing.set(true);
    try {
      await this.api.removeDemoData();
      this.changed.emit(await this.api.system());
      this.notify.success('settings.system.demoRemoved');
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.removing.set(false);
    }
  }
}
