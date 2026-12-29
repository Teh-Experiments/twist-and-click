import { Dialog } from '@angular/cdk/dialog';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { NEVER, catchError, throwError } from 'rxjs';
import { isLoginPage } from './login-address.utils';
import { NotifyService } from './notify.service';
import { SessionService } from './session.service';

/**
 * Asks the API for JSON (so Laravel answers 401/422 instead of redirecting)
 * in the interface language,
 * sends the user to the login page when their session has ended (in the public
 * demo it says that their copy is gone), saves nothing from a page of someone
 * who is no longer the one logged in, checks who is when it refuses,
 * and switches to the update screen when the database needs updating.
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const dialogs = inject(Dialog);
  const injector = inject(Injector);
  const request = req.url.startsWith('api/')
    ? req.clone({
        setHeaders: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          // LanguageService keeps <html lang> in sync with the interface language.
          'Accept-Language': document.documentElement.lang || 'es',
        },
      })
    : req;

  // Nothing typed by one person is saved for the next one on the same computer.
  const saves = req.method !== 'GET' && req.url.startsWith('api/') && !isAuthCall(req.url);
  if (saves && session.leaveToSomeoneElse()) return NEVER;

  return next(request).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && !isAuthCall(req.url)) {
        // Asked for only now: hardly any answer needs it.
        if (session.demo() && session.user()) injector.get(NotifyService).info('demo.expired');
        session.user.set(null);
        // One left open would cover the login page.
        dialogs.closeAll();
        // Several requests can fail at once: only the first knows which page it was.
        if (!isLoginPage(router.url))
          router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      }
      if (err instanceof HttpErrorResponse && err.status === 403 && !isAuthCall(req.url))
        if (!err.error?.demo_locked) void session.checkWhoIsHere();
      if (err instanceof HttpErrorResponse && err.status === 503 && err.error?.update_required) {
        session.updateRequired.set(true);
      }
      return throwError(() => err);
    }),
  );
};

function isAuthCall(url: string): boolean {
  return url.startsWith('api/auth/') || url === 'api/session';
}
