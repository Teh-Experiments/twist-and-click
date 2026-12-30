import { Component, computed, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { renderSVG } from 'uqr';
import { NotifyService } from '../../../core/notify.service';
import { SessionService } from '../../../core/session.service';
import { FORM } from '../../../shared/form.imports';
import { sendFormOrNotify } from '../../../shared/forms/form-errors.utils';
import { UI } from '../../../shared/ui.imports';
import { ProfileApiService } from '../../../core/profile-api.service';

/** A new authenticator app being set up: its secret, also as a QR code. */
interface Setup {
  secret: string;
  qr: string;
}

/**
 * Profile > Two-step login: after the password, a code from an
 * authenticator app on the phone. Turning it on shows a QR code, asks for a
 * first code, then shows the recovery codes once.
 */
@Component({
  selector: 'app-two-factor',
  imports: [UI, FORM],
  templateUrl: './two-factor.component.html',
  styleUrl: './two-factor.component.scss',
})
export class TwoFactorComponent {
  private readonly profile = inject(ProfileApiService);
  private readonly notify = inject(NotifyService);
  protected readonly session = inject(SessionService);

  protected readonly on = computed(() => !!this.session.user()?.two_factor);
  protected readonly setup = signal<Setup | null>(null);
  protected readonly recoveryCodes = signal<string[] | null>(null);

  private readonly passwordModel = signal({ current_password: '' });
  protected readonly passwordForm = form(this.passwordModel, (p) => required(p.current_password), {
    submission: {
      action: (f) =>
        sendFormOrNotify(f, this.notify, async () => {
          const password = this.passwordModel().current_password;
          if (this.on()) {
            await this.profile.disableTwoFactor(password);
            this.session.user.update((u) => (u ? { ...u, two_factor: false } : u));
            this.notify.success('profile.twoFactor.turnedOff');
          } else {
            const { secret, uri } = await this.profile.startTwoFactor(password);
            const svg = renderSVG(uri, { border: 2 });
            this.setup.set({ secret, qr: 'data:image/svg+xml;base64,' + btoa(svg) });
          }
          f().reset({ current_password: '' });
        }),
    },
  });

  private readonly codeModel = signal({ code: '' });
  protected readonly codeForm = form(this.codeModel, (p) => required(p.code), {
    submission: {
      action: (f) =>
        sendFormOrNotify(f, this.notify, async () => {
          const res = await this.profile.confirmTwoFactor(this.codeModel().code.trim());
          this.session.user.set(res.user);
          this.setup.set(null);
          this.recoveryCodes.set(res.recovery_codes);
          f().reset({ code: '' });
        }),
    },
  });

  /** The secret in groups of four, easier to type into an app by hand. */
  protected grouped(secret: string): string {
    return secret.replace(/(.{4})/g, '$1 ').trim();
  }

  protected cancel(): void {
    this.setup.set(null);
  }

  async copyCodes(): Promise<void> {
    try {
      await navigator.clipboard.writeText((this.recoveryCodes() ?? []).join('\n'));
      this.notify.success('profile.twoFactor.copied');
    } catch {
      // Some browsers refuse; the codes are on screen to copy by hand.
      this.notify.failed('profile.twoFactor.copyFailed');
    }
  }

  protected done(): void {
    this.recoveryCodes.set(null);
  }
}
