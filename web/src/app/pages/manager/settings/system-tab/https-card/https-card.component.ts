import { Component, inject, input, output } from '@angular/core';
import { NotifyService } from '../../../../../core/notify.service';
import { SystemApiService } from '../../../../../core/system-api.service';
import { SystemInfo } from '../../../../../core/school.model';
import { SavedSwitchComponent } from '../../../../../shared/forms/saved-switch/saved-switch.component';
import { UI } from '../../../../../shared/ui.imports';

/**
 * Settings > System: "Force HTTPS". The app writes the redirect into its
 * .htaccess (and puts it back after updates). It can only be turned on from
 * a page opened with https, so the certificate is known to work.
 */
@Component({
  selector: 'app-https-card',
  imports: [UI, SavedSwitchComponent],
  templateUrl: './https-card.component.html',
  styleUrl: './https-card.component.scss',
})
export class HttpsCardComponent {
  private readonly api = inject(SystemApiService);
  private readonly notify = inject(NotifyService);

  readonly https = input.required<SystemInfo['https']>();
  /** The switch after a change. */
  readonly changed = output<boolean>();

  protected readonly save = async (enabled: boolean) => {
    const res = await this.api.setHttps(enabled);
    this.changed.emit(res.enabled);
    this.notify.success('common.saved');
  };
}
