import { ApplicationInitStatus, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { LanguageService } from './core/language.service';
import { NotifyService } from './core/notify.service';
import { PageTitleService } from './core/page-title.service';
import { PreviousPageService } from './core/previous-page.service';
import { SessionService } from './core/session.service';
import { SteadyPressService } from './core/steady-press.service';
import { ThemeService } from './core/theme.service';
import { UnsavedService } from './shared/unsaved/unsaved.service';
import { appConfig, initApp } from './app.config';

const GONE = 'Failed to fetch dynamically imported module: /chunk-A.js';

@Component({ template: '' })
class Blank {}

describe('app start-up', () => {
  const session = {
    load: vi.fn(),
    unknown: signal<unknown>(null),
    user: () => ({ locale: 'en' }),
    school: () => ({ locale: 'es', accent_color: '#123456', skin: 'bosque' }),
  };
  const language = { init: vi.fn(), preload: vi.fn() };
  const theme = { applySchool: vi.fn() };
  const unsaved = { start: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    session.unknown.set(null);
    TestBed.configureTestingModule({
      providers: [
        { provide: SessionService, useValue: session },
        { provide: LanguageService, useValue: language },
        { provide: ThemeService, useValue: theme },
        { provide: UnsavedService, useValue: unsaved },
      ],
    });
  });

  it("loads the session, then the school's skin and colour and the language", async () => {
    session.load.mockImplementation(async () => {
      // The likely language is already on its way.
      expect(language.preload).toHaveBeenCalled();
    });
    const steady = vi.spyOn(TestBed.inject(SteadyPressService), 'start').mockReturnValue();
    await TestBed.runInInjectionContext(() => initApp());
    expect(session.load).toHaveBeenCalled();
    expect(theme.applySchool).toHaveBeenCalledWith({
      locale: 'es',
      accent_color: '#123456',
      skin: 'bosque',
    });
    expect(language.init).toHaveBeenCalledWith('en', 'es');
    expect(steady).toHaveBeenCalled();
    expect(unsaved.start).toHaveBeenCalled();
  });

  it('still starts when the API is unreachable', async () => {
    const offline = new Error('offline');
    session.load.mockRejectedValue(offline);
    await TestBed.runInInjectionContext(() => initApp());
    expect(language.init).toHaveBeenCalled();
    // Nobody knows who is logged in: the page says so, not the login page.
    expect(session.unknown()).toBe(offline);
  });

  describe('once it has started', () => {
    async function start() {
      TestBed.configureTestingModule({ providers: appConfig.providers });
      // The router's own page names and errors, without the pages themselves.
      const router = TestBed.inject(Router);
      router.resetConfig([
        { path: 'list', title: 'nav.students', component: Blank },
        { path: 'one', title: 'nav.stats', component: Blank },
        { path: 'gone', loadComponent: () => Promise.reject(new TypeError(GONE)) },
      ]);
      await TestBed.inject(ApplicationInitStatus).donePromise;
      return router;
    }

    it('has the texts of every language', async () => {
      await start();
      const translate = TestBed.inject(TranslateService);
      for (const [lang, add] of Object.entries({
        es: 'Añadir visitante',
        en: 'Add a visitor',
        fr: 'Ajouter un visiteur',
        de: 'Gast hinzufügen',
      })) {
        await firstValueFrom(translate.use(lang));
        expect(translate.instant('visitors.add')).toBe(add);
      }
    });

    it('names the browser tab after each page', async () => {
      const router = await start();
      const named = vi.spyOn(TestBed.inject(PageTitleService), 'updateTitle');
      await router.navigateByUrl('/list');
      expect(named).toHaveBeenCalled();
    });

    it('goes back to a page as it was left', async () => {
      const router = await start();
      await router.navigateByUrl('/list?q=eva');
      await router.navigateByUrl('/one');
      expect(TestBed.inject(PreviousPageService).queryFor('/list')).toEqual({ q: 'eva' });
    });

    it('says so when the code of a page is gone', async () => {
      const router = await start();
      const failed = vi.spyOn(TestBed.inject(NotifyService), 'failed').mockReturnValue();
      // Opened anew once already.
      sessionStorage.setItem('twist-and-click.reloaded', '/gone');
      await router.navigateByUrl('/gone').catch(() => undefined);
      expect(failed).toHaveBeenCalledWith('common.loadFailed');
    });
  });
});
