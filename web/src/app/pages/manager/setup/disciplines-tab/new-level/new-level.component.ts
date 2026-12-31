import { Component, inject, input, output, signal } from '@angular/core';
import { form, validate } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { NotifyService } from '../../../../../core/notify.service';
import { SetupApiService } from '../../../../../core/setup-api.service';
import { FORM } from '../../../../../shared/form.imports';
import { sendFormOrNotify } from '../../../../../shared/forms/form-errors.utils';
import { resetToSaved } from '../../../../../shared/forms/keep-typed.utils';

/**
 * The box under a discipline's levels that adds a new one. Keeps the name
 * when adding fails, and tells the page when a level was added.
 */
@Component({
  selector: 'app-new-level',
  imports: [FORM, HlmButton, TranslatePipe],
  templateUrl: './new-level.component.html',
  styleUrl: './new-level.component.scss',
})
export class NewLevelComponent {
  private readonly api = inject(SetupApiService);
  private readonly notify = inject(NotifyService);

  readonly disciplineId = input.required<number>();
  /** A level was added: the list should reload. */
  readonly added = output<void>();

  private readonly model = signal({ name: '' });
  protected readonly form = form(
    this.model,
    (p) => validate(p.name, ({ value }) => (value().trim() ? null : { kind: 'required' })),
    {
      submission: {
        action: (f) =>
          sendFormOrNotify(f, this.notify, async () => {
            const sent = this.model();
            await this.api.createLevel(this.disciplineId(), sent.name.trim());
            resetToSaved(f, sent, { name: '' });
            this.added.emit();
          }),
      },
    },
  );
}
