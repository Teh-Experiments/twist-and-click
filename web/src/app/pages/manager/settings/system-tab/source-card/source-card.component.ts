import { Component, inject, input, output } from '@angular/core';
import { form } from '@angular/forms/signals';
import { NotifyService } from '../../../../../core/notify.service';
import { SystemApiService } from '../../../../../core/system-api.service';
import { SystemInfo } from '../../../../../core/school.model';
import { SessionService } from '../../../../../core/session.service';
import { FORM } from '../../../../../shared/form.imports';
import { sendFormOrNotify } from '../../../../../shared/forms/form-errors.utils';
import { resetToSaved } from '../../../../../shared/forms/keep-typed.utils';
import { UI } from '../../../../../shared/ui.imports';
import { unsavedForm } from '../../unsaved-form.utils';

/**
 * Settings > System: where the code this school runs is published. Only a
 * school that publishes a changed version fills it in, if it wants to; empty, the link goes to the address that comes with the version.
 */
@Component({
  selector: 'app-source-card',
  imports: [UI, FORM],
  templateUrl: './source-card.component.html',
  styleUrl: './source-card.component.scss',
})
export class SourceCardComponent {
  private readonly api = inject(SystemApiService);
  private readonly notify = inject(NotifyService);
  private readonly session = inject(SessionService);

  readonly source = input.required<SystemInfo['source']>();
  /** The link and the school's own address after a change. */
  readonly changed = output<SystemInfo['source']>();

  private readonly model = unsavedForm(this.source, (s) => ({ source_url: s.own ?? '' }));
  protected readonly form = form(this.model, {
    submission: {
      action: (f) =>
        sendFormOrNotify(f, this.notify, async () => {
          const sent = this.model();
          const saved = await this.api.setSource(sent.source_url.trim() || null);
          resetToSaved(f, sent, { source_url: saved.own ?? '' });
          this.changed.emit(saved);
          // The login page shows the new link without loading the app again.
          await this.session.load();
          this.notify.success('common.saved');
        }),
    },
  });
}
