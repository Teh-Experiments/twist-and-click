import { Injectable, inject, signal } from '@angular/core';
import { NavigationEnd, Params, Router } from '@angular/router';

/** How many pages back it remembers. */
const KEPT = 30;

/**
 * The address of the page each page was opened from, so a "back" link returns
 * to it as it was left: its filters, term, search or week, which live in the
 * address. It keeps the way to the page on screen, one address for each page
 * in a row, whatever filters or tabs were picked there.
 */
@Injectable({ providedIn: 'root' })
export class PreviousPageService {
  private readonly router = inject(Router);
  private readonly way = signal<string[]>([]);

  start(): void {
    this.router.events.subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      const url = e.urlAfterRedirects;
      this.way.update((way) => {
        const same = way.length > 0 && pathOf(way.at(-1)!) === pathOf(url);
        return [...(same ? way.slice(0, -1) : way), url].slice(-KEPT);
      });
    });
  }

  /**
   * What to add to a link to `path`: how that page was left, when they come
   * from it. A look at another page on the way (a class, from a student's page)
   * doesn't lose it: what counts then is where they first came from.
   */
  queryFor(path: string): Params | null {
    const way = this.way();
    const page = pathOf(way.at(-1) ?? '');
    for (let i = way.length - 1; i > 0; i--) {
      if (pathOf(way[i]!) === page && pathOf(way[i - 1]!) === path)
        return this.router.parseUrl(way[i - 1]!).queryParams;
    }
    return null;
  }
}

/** An address without its filters. */
export function pathOf(url: string): string {
  return url.split(/[?#]/)[0]!;
}
