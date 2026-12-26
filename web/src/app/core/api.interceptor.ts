import { Dialog } from '@angular/cdk/dialog';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { isLoginPage } from './login-address.utils';
import { NotifyService } from './notify.service';
import { SessionService } from './session.service';

/**
 * Asks the API for JSON (so Laravel answers 401/422 instead of redirecting)
 * in the interface language,
 * sends the user to the login page when their session has ended (in the public
 * demo it says that their copy is gone), checks who is logged in when it refuses,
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

  return next(request).pipe(
    catchError((err: unknown) => {
      const isAuthCall = req.url.startsWith('api/auth/') || req.url === 'api/session';
      if (err instanceof HttpErrorResponse && err.status === 401 && !isAuthCall) {
        // Asked for only now: the texts it needs come through here too.
        if (session.demo() && session.user()) injector.get(NotifyService).info('demo.expired');
        session.user.set(null);
        // One left open would cover the login page.
        dialogs.closeAll();
        // Several requests can fail at once: only the first knows which page it was.
        if (!isLoginPage(router.url))
          router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      }
      if (err instanceof HttpErrorResponse && err.status === 403 && !isAuthCall)
        if (!err.error?.demo_locked) void session.checkWhoIsHere();
      if (err instanceof HttpErrorResponse && err.status === 503 && err.error?.update_required) {
        session.updateRequired.set(true);
      }
      return throwError(() => err);
    }),
  );
};
