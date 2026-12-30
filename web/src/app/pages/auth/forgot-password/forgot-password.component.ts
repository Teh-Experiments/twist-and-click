import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { email, form, required } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { FORM } from '../../../shared/form.imports';
import { sendForm } from '../../../shared/forms/form-errors.utils';
import { UI } from '../../../shared/ui.imports';
import { AuthCardComponent } from '../auth-card/auth-card.component';
import { SessionService } from '../../../core/session.service';

@Component({
  selector: 'app-forgot-password-page',
  imports: [UI, FORM, RouterLink, AuthCardComponent],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss',
})
export class ForgotPasswordComponent {
  private readonly session = inject(SessionService);
  private readonly translate = inject(TranslateService);

  /** ?email= in the address, from a link that had expired. */
  readonly email = input<string>();

  protected readonly sent = signal(false);
  protected readonly error = signal('');
  private readonly model = linkedSignal(() => ({ email: this.email() ?? '' }));
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.email);
      email(p.email);
    },
    {
      submission: {
        action: (f) =>
          sendForm(f, this.error, this.translate, async () => {
            await this.session.forgotPassword(this.model().email);
            this.sent.set(true);
          }),
      },
    },
  );
}
