import { DOCUMENT, ViewportScroller } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { whenPageCanScroll } from '../shared/scroll-to.utils';

/**
 * Opens every page at its top. Without it a page opened from a link far down
 * another one starts at that same height. Going back is left to the browser,
 * which returns to where the person was, and so is a change of filters or
 * tab, which stays on the same page. A link in a sheet, such as "More" on
 * phones, goes to the top when the sheet has closed.
 *
 * The keyboard goes to the page too, going back included: else it would stay
 * on a link that is gone, and a screen reader would say nothing.
 */
@Injectable({ providedIn: 'root' })
export class PageScrollService {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly viewport = inject(ViewportScroller);
  private path = '';
  private back = false;

  start(): void {
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) this.back = e.navigationTrigger === 'popstate';
      if (!(e instanceof NavigationEnd)) return;
      const path = e.urlAfterRedirects.split(/[?#]/)[0]!;
      // The first page of a visit is the browser's too: a reload stays where it was.
      if (this.path && path !== this.path) {
        const back = this.back;
        whenPageCanScroll(() => {
          if (!back) this.viewport.scrollToPosition([0, 0]);
          this.focusPage();
        });
      }
      this.path = path;
    });
  }

  /** Unless the page has already put the keyboard in one of its fields. */
  private focusPage(): void {
    const main = this.document.getElementById('main');
    if (main && !main.contains(this.document.activeElement)) main.focus({ preventScroll: true });
  }
}
