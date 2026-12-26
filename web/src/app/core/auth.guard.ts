import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from './session.model';
import { SessionService } from './session.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionService);
  if (session.user()) return true;
  const returnUrl = state.url === '/' ? undefined : state.url;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl } });
};

/** Login and password pages are for logged-out visitors only. */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const user = session.user();
  return !user || inject(Router).parseUrl(session.homeFor(user));
};

export function roleGuard(role: Role): CanActivateFn {
  return () => {
    const session = inject(SessionService);
    const user = session.user();
    const allowed = user?.role === role && !user.two_factor_required;
    return allowed || inject(Router).parseUrl(session.homeFor(user));
  };
}

/** Sends "/" to the right home page for the logged-in role. */
export const homeRedirectGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return inject(Router).parseUrl(session.homeFor(session.user()));
};
