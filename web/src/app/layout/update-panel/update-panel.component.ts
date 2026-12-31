import { Component, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { FormErrorComponent } from '../../shared/forms/form-error/form-error.component';
import { UI } from '../../shared/ui.imports';
import { errorMessage } from '../../core/notify.service';
import { SystemApiService } from '../../core/system-api.service';
import { SessionService } from '../../core/session.service';

/**
 * Shown instead of the pages after a new version has been uploaded and
 * before its database changes are applied. A manager applies them with one
 * button; students are asked to come back in a few minutes.
 */
@Component({
  selector: 'app-update-panel',
  imports: [UI, HlmSpinner, FormErrorComponent],
  templateUrl: './update-panel.component.html',
  styleUrl: './update-panel.component.scss',
})
export class UpdatePanelComponent {
  protected readonly session = inject(SessionService);
  private readonly api = inject(SystemApiService);
  private readonly translate = inject(TranslateService);

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  async update(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.updateDatabase();
      // Start again on the new version with fresh data.
      this.reload();
    } catch (err) {
      this.error.set(errorMessage(err, this.translate));
      this.busy.set(false);
    }
  }

  reload(): void {
    location.reload();
  }
}
