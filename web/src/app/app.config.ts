import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withNavigationErrorHandler,
} from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { routes } from './app.routes';
import { apiInterceptor } from './core/api.interceptor';
import { HomeScreenService } from './core/home-screen.service';
import { LanguageService } from './core/language.service';
import { openMissingPage } from './core/missing-page.utils';
import { PageScrollService } from './core/page-scroll.service';
import { PageTitleService } from './core/page-title.service';
import { PreviousPageService } from './core/previous-page.service';
import { PushService } from './core/push.service';
import { SessionService } from './core/session.service';
import { provideTexts } from './core/text-loader.config';
import { SteadyPressService } from './core/steady-press.service';
import { ThemeService } from './core/theme.service';
import { loadAppIcons, provideAppIcons } from './core/icon-loader.config';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

/**
 * Loads the session and the interface language before the first page
 * renders. The language this device used last and the icons are asked for
 * at the same time as the session, not after it.
 */
export async function initApp(): Promise<void> {
  const session = inject(SessionService);
  const language = inject(LanguageService);
  const theme = inject(ThemeService);
  language.preload();
  inject(PageScrollService).start();
  inject(PreviousPageService).start();
  inject(SteadyPressService).start();
  inject(PushService).start();
  inject(HomeScreenService).start();
  void loadAppIcons();
  try {
    await session.load();
  } catch (err) {
    // The API is unreachable: AppComponent offers to try again.
    session.unknown.set(err);
  }
  theme.applySchool(session.school());
  await language.init(session.user()?.locale, session.school()?.locale);
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withNavigationErrorHandler(openMissingPage)),
    { provide: TitleStrategy, useExisting: PageTitleService },
    // Laravel sets the XSRF-TOKEN cookie; Angular sends it back as X-XSRF-TOKEN by default.
    provideHttpClient(withInterceptors([apiInterceptor])),
    // No fallback language: every file in public/i18n holds the same keys (see language.service.spec.ts).
    provideTranslateService({ loader: provideTexts() }),
    provideAppInitializer(initApp),
    provideSpartanHlm(),
    provideAppIcons(),
  ],
};
