import { Injectable, inject } from '@angular/core';
import { Params, Router } from '@angular/router';
import { pathOf } from './previous-page.service';

/**
 * Writes what is chosen on a page (a filter, a tab, a term) in its address, so
 * that coming back finds it as it was. It takes no step in the browser's
 * history, and leaves alone what the rest of the page keeps there.
 */
@Injectable({ providedIn: 'root' })
export class AddressService {
  private readonly router = inject(Router);
  /** What is on its way to the address, and of which page: the next write takes it along. */
  private pending: Params = {};
  private page = '';

  /** A null takes that one out of the address. */
  write(params: Params): void {
    const page = pathOf(this.router.url);
    const sent = { ...(page === this.page ? this.pending : {}), ...params };
    this.page = page;
    this.pending = sent;
    const writing = this.router.navigate([], {
      queryParams: sent,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    void Promise.resolve(writing).then(() => {
      if (this.pending === sent) this.pending = {};
    });
  }
}
