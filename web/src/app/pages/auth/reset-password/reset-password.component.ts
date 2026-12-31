import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { FORM } from '../../../shared/form.imports';
import { UI } from '../../../shared/ui.imports';
import { PasswordRulesComponent } from '../../../shared/ui/password-rules/password-rules.component';
import { sendForm } from '../../../shared/forms/form-errors.utils';
import { matchingPassword, strongPassword } from '../../../shared/forms/password.validators';
import { AuthCardComponent } from '../auth-card/auth-card.component';
import { AuthApiService } from '../../../core/auth-api.service';
import { LogoutService } from '../../../core/logout.service';
import { NotifyService } from '../../../core/notify.service';
import { SessionService } from '../../../core/session.service';

/**
 * Reached from the password email, and from the invitation email of new
 * students and teachers, so it is not limited to logged-out visitors.
 */
@Component({
  selector: 'app-reset-password-page',
  imports: [UI, FORM, RouterLink, AuthCardComponent, PasswordRulesComponent],
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.scss',
})
export class ResetPasswordComponent {
  private readonly api = inject(AuthApiService);
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly leaving = inject(LogoutService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);

  /** Both come from the link in the email. */
  readonly token = input('');
  readonly email = input('');
  /** Set on invitation links for new students. */
  readonly welcome = input(false, {
    transform: (v: unknown) => v === true || v === '1' || v === 'true',
  });

  protected readonly error = signal('');
  /** The link in the email no longer works: only a new one helps. */
  protected readonly oldLink = signal(false);
  private readonly model = signal({ password: '', password_confirmation: '' });
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.password);
      strongPassword(p.password);
      required(p.password_confirmation);
      matchingPassword(p.password_confirmation, p.password);
    },
    {
      submission: {
        action: (f) => sendForm(f, this.error, this.translate, () => this.save()),
      },
    },
  );

  private async save(): Promise<void> {
    this.oldLink.set(false);
    try {
      await this.api.resetPassword({
        token: this.token(),
        email: this.email(),
        invite: this.welcome(),
        ...this.model(),
      });
    } catch (err) {
      // The API says it of the email, which is not in this form.
      this.oldLink.set(err instanceof HttpErrorResponse && !!err.error?.errors?.email);
      throw err;
    }
    this.notify.success('auth.passwordSaved');
    if (this.session.user()) await this.leaving.logout();
    else await this.router.navigateByUrl('/login');
  }
}
