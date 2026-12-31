import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { email, form, required } from '@angular/forms/signals';
import { LanguageService } from '../../core/language.service';
import { LogoutService } from '../../core/logout.service';
import { NotifyService } from '../../core/notify.service';
import { PushService } from '../../core/push.service';
import { User } from '../../core/session.model';
import { SessionService } from '../../core/session.service';
import { ThemeService } from '../../core/theme.service';
import { changesOf } from '../../shared/changes.utils';
import { FORM } from '../../shared/form.imports';
import { focusFirstError, sendFormOrNotify } from '../../shared/forms/form-errors.utils';
import { matchingPassword, strongPassword } from '../../shared/forms/password.validators';
import { PasswordRulesComponent } from '../../shared/ui/password-rules/password-rules.component';
import { BadgeShelfComponent } from '../../shared/achievements/badge-shelf/badge-shelf.component';
import { MyLevelsComponent } from '../../shared/levels/my-levels/my-levels.component';
import { SchoolContactComponent } from '../../shared/school-contact/school-contact.component';
import { ThemeModesComponent } from '../../shared/theme-modes/theme-modes.component';
import { UI } from '../../shared/ui.imports';
import { CalendarLinkComponent } from './calendar-link/calendar-link.component';
import { NotificationsCardComponent } from './notifications-card/notifications-card.component';
import { ProfileDetails, ProfileApiService } from '../../core/profile-api.service';
import { TwoFactorComponent } from './two-factor/two-factor.component';
import { languageOptions } from '../../shared/forms/select/select.utils';
import { initials } from '../../shared/student-avatar.utils';

const EMPTY_PASSWORD = { current_password: '', password: '', password_confirmation: '' };

/** Without a language of their own, any they save is a change. */
function shownOf(user: User | null): Omit<ProfileDetails, 'current_password'> {
  return { name: user?.name ?? '', email: user?.email ?? '', locale: user?.locale ?? '' };
}

/**
 * Who is signed in (with logging out), personal details and language,
 * appearance (unless the school set one for everyone), and password.
 */
@Component({
  selector: 'app-profile-page',
  imports: [
    UI,
    FORM,
    ThemeModesComponent,
    PasswordRulesComponent,
    CalendarLinkComponent,
    NotificationsCardComponent,
    TwoFactorComponent,
    BadgeShelfComponent,
    MyLevelsComponent,
    SchoolContactComponent,
  ],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent {
  private readonly profile = inject(ProfileApiService);
  private readonly push = inject(PushService);
  protected readonly session = inject(SessionService);
  private readonly notify = inject(NotifyService);
  protected readonly leaving = inject(LogoutService);
  private readonly calendar = viewChild(CalendarLinkComponent);
  protected readonly language = inject(LanguageService);
  protected readonly languages = languageOptions(this.language.available);
  protected readonly theme = inject(ThemeService);
  /** The letters on the avatar: the first of up to two names. */
  protected readonly initials = computed(() => initials(this.session.user()?.name ?? ''));
  /** Two-step login: for whoever may turn it on, or still has it on. Never in the demo. */
  protected readonly twoFactor = computed(() => {
    const user = this.session.user();
    return !this.session.demo() && !!(user?.two_factor_allowed || user?.two_factor);
  });
  private readonly user = this.session.user();

  /** What the account had when it was last read, to send only what changes here. */
  private shown = shownOf(this.user);
  private readonly detailsModel = signal({
    ...this.shown,
    locale: this.user?.locale ?? this.language.current(),
    current_password: '',
  });
  /** A new email address needs the password, so a borrowed session cannot move the account. */
  protected readonly emailChanged = computed(
    () =>
      this.detailsModel().email.trim().toLowerCase() !==
      (this.session.user()?.email ?? '').toLowerCase(),
  );
  protected readonly details = form(
    this.detailsModel,
    (p) => {
      required(p.name);
      required(p.email);
      email(p.email);
      required(p.locale);
      required(p.current_password, { when: () => this.emailChanged() });
    },
    {
      submission: {
        onInvalid: focusFirstError,
        action: (f) =>
          sendFormOrNotify(f, this.notify, async () => {
            const sent = this.detailsModel();
            const { current_password, ...details } = sent;
            // Only what they changed here: the rest may have been changed in another tab since.
            const changed = changesOf(details, this.shown);
            const user = await this.profile.saveDetails(
              this.emailChanged() ? { ...changed, current_password } : changed,
            );
            this.shown = shownOf(user);
            this.detailsModel.update((now) => ({
              ...this.shown,
              locale: user.locale ?? details.locale,
              current_password: '',
              // Typed while it was being saved: still there, to save next.
              ...changesOf(now, sent),
            }));
            this.session.user.set(user);
            if (user.locale) await this.language.use(user.locale);
            this.notify.success('common.saved');
          }),
      },
    },
  );

  private readonly passwordModel = signal({ ...EMPTY_PASSWORD });
  protected readonly password = form(
    this.passwordModel,
    (p) => {
      required(p.current_password);
      required(p.password);
      strongPassword(p.password);
      required(p.password_confirmation);
      matchingPassword(p.password_confirmation, p.password);
    },
    {
      submission: {
        onInvalid: focusFirstError,
        action: (f) =>
          sendFormOrNotify(f, this.notify, async () => {
            await this.profile.savePassword(this.passwordModel());
            void this.push.renew().catch(() => undefined);
            f().reset({ ...EMPTY_PASSWORD });
            // The old link stops working with the old password.
            void this.calendar()?.reload();
            this.notify.success('auth.passwordSaved');
          }),
      },
    },
  );
}
