import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from './session.service';

/** Sends every page to the install wizard until the school has been installed. */
export const installedGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  // Stays at the address asked for, so that loading it again opens it.
  if (session.unknown()) return new Promise<boolean>(() => undefined);
  return session.installed() || inject(Router).parseUrl('/install');
};

/** The install wizard is only reachable before installation. */
export const notInstalledGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  return !session.installed() || inject(Router).parseUrl('/');
};
