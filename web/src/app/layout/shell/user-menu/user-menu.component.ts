import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { LanguageService } from '../../../core/language.service';
import { LogoutService } from '../../../core/logout.service';
import { NotifyService } from '../../../core/notify.service';
import { SessionService } from '../../../core/session.service';
import { THEME_MODES } from '../../../core/theme-modes.config';
import { ThemeService } from '../../../core/theme.service';
import { InstallAppService } from '../../../shared/install-app/install-app.service';

/**
 * The menu behind the user's name: their profile, how to reach the school,
 * installing the app (on a phone), the theme (unless the school set one for everyone), the language and the way out.
 *
 * The host is "contents" so the popup lays out the menu itself: inside a host
 * box the menu would be inline and lose its background and width.
 */
@Component({
  selector: 'app-user-menu',
  imports: [RouterLink, NgIcon, TranslatePipe, HlmDropdownMenuImports],
  templateUrl: './user-menu.component.html',
  styleUrl: './user-menu.component.scss',
  host: { class: 'contents' },
})
export class UserMenuComponent {
  protected readonly session = inject(SessionService);
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  private readonly notify = inject(NotifyService);
  protected readonly install = inject(InstallAppService);
  protected readonly leaving = inject(LogoutService);

  protected readonly themeModes = THEME_MODES;

  /**
   * Changes the language. One chosen in the profile comes before the device's,
   * so that one changes too, or the old one would be back with the next page.
   */
  protected async pick(code: string): Promise<void> {
    await this.language.use(code);
    // Its texts did not come, or another one was chosen meanwhile.
    if (this.language.current() !== code || !this.session.user()?.locale) return;
    try {
      await this.session.saveLocale(code);
    } catch (err) {
      this.notify.error(err);
    }
  }
}
