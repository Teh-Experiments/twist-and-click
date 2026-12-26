import { Component, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { email, form, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { FORM } from '../../../shared/form.imports';
import { sendForm } from '../../../shared/forms/form-errors.utils';
import { UI } from '../../../shared/ui.imports';
import { AuthCardComponent } from '../auth-card/auth-card.component';
import { LanguageService } from '../../../core/language.service';
import { isLoginPage } from '../../../core/login-address.utils';
import { errorMessage } from '../../../core/notify.service';
import { Role, User } from '../../../core/session.model';
import { SessionService } from '../../../core/session.service';

@Component({
  selector: 'app-login-page',
  imports: [UI, FORM, RouterLink, AuthCardComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  protected readonly session = inject(SessionService);
  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  /** Where to go after login, set by the auth guard. */
  readonly returnUrl = input<string>();

  /** The install wizard comes here with the new manager's email. */
  private readonly installedEmail: string | undefined = history.state?.email;
  protected readonly justInstalled = !!this.installedEmail;

  protected readonly error = signal('');
  private readonly model = signal({
    email: this.installedEmail ?? '',
    password: '',
    remember: true,
  });
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.email);
      email(p.email);
      required(p.password);
    },
    {
      submission: {
        action: (f) => sendForm(f, this.error, this.translate, () => this.login()),
      },
    },
  );

  protected readonly trying = signal(false);

  /** The password was right and the account uses an authenticator app. */
  protected readonly askCode = signal(false);
  private readonly codeModel = signal({ code: '' });
  protected readonly codeForm = form(this.codeModel, (p) => required(p.code), {
    submission: {
      action: (f) =>
        sendForm(f, this.error, this.translate, async () =>
          this.enter(await this.session.twoFactor(this.codeModel().code.trim())),
        ),
    },
  });

  /** The code's box takes the focus as it appears: it is the only thing to fill in. */
  private readonly codeBox = viewChild<ElementRef<HTMLInputElement>>('code');
  private readonly focusCode = effect(() => this.codeBox()?.nativeElement.focus());

  /** Back to email and password (the code waits only a few minutes). */
  protected restart(): void {
    this.askCode.set(false);
    this.codeModel.set({ code: '' });
    this.error.set('');
  }

  /** The public demo's "Try as a manager / teacher / student" buttons. */
  async tryAs(role: Role): Promise<void> {
    this.trying.set(true);
    this.error.set('');
    try {
      await this.enter(await this.session.demoLogin(role));
    } catch (err) {
      this.error.set(errorMessage(err, this.translate));
    } finally {
      this.trying.set(false);
    }
  }

  private async login(): Promise<void> {
    const { email, password, remember } = this.model();
    const user = await this.session.login(email, password, remember);
    if (user) await this.enter(user);
    else this.askCode.set(true);
  }

  private async enter(user: User): Promise<void> {
    if (user.locale) await this.language.use(user.locale, false);
    const target = this.returnUrl();
    await this.router.navigateByUrl(
      target?.startsWith('/') && !isLoginPage(target) ? target : this.session.homeFor(user),
    );
  }
}
