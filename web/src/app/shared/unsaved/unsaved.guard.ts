import { inject } from '@angular/core';
import { CanDeactivateFn, Route, Routes } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { UnsavedService } from './unsaved.service';

/** Asks before leaving a page with changes not saved. Whoever is logged out has already gone. */
export const unsavedGuard: CanDeactivateFn<unknown> = () =>
  !inject(SessionService).user() || inject(UnsavedService).mayLeave();

/** The same routes, each page of them asking before typed changes are lost. */
export function askingToLeave(routes: Routes): Routes {
  return routes.map((route): Route => ({
    ...route,
    ...(route.children ? { children: askingToLeave(route.children) } : {}),
    ...(route.loadComponent
      ? { canDeactivate: [...(route.canDeactivate ?? []), unsavedGuard] }
      : {}),
  }));
}
