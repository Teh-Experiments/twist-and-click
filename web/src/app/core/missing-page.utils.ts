import { DOCUMENT, LocationStrategy } from '@angular/common';
import { inject } from '@angular/core';
import { NavigationError } from '@angular/router';
import { keepHere, readKept } from './device-storage.utils';
import { NotifyService } from './notify.service';

/** What Chrome, Firefox and Safari say when the code of a page is not there. */
const MISSING =
  /dynamically imported module|importing a module script failed|not a valid javascript mime type/i;
const TRIED = 'twist-and-click.reloaded';

/**
 * The code of each page is asked for when it is first opened. After an update
 * a tab left open asks for files that are gone: opening the page anew brings
 * the new version. Tried once for each address, and not offline; otherwise it
 * says the page could not be loaded, so a click never does nothing.
 */
export function openMissingPage(error: NavigationError): void {
  if (!MISSING.test(String((error.error as Error | null)?.message ?? error.error))) return;
  const window = inject(DOCUMENT).defaultView!;
  const notify = inject(NotifyService);
  if (window.navigator.onLine && noteFirstTry(error.url)) {
    window.location.assign(inject(LocationStrategy).prepareExternalUrl(error.url));
  } else {
    notify.error(null, 'common.loadFailed');
  }
}

/** False when it was tried before, or the browser keeps nothing: it would open it anew for ever. */
function noteFirstTry(url: string): boolean {
  if (readKept(TRIED, 'sessionStorage') === url) return false;
  keepHere(TRIED, url, 'sessionStorage');
  return readKept(TRIED, 'sessionStorage') === url;
}
