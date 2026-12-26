import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { isoDateIn } from '../shared/dates.utils';
import { SessionService } from './session.service';

/**
 * The school's clock: what time it is and which day it is in the school's
 * time zone (not the device's), moving on by itself every minute, so a page
 * left open overnight moves to the new day at midnight.
 */
@Injectable({ providedIn: 'root' })
export class SchoolClockService {
  private readonly session = inject(SessionService);

  /** Milliseconds since 1970, refreshed every minute and when the tab comes back. */
  readonly now = signal(Date.now());
  /** The school's time zone, or the device's until the school is known. */
  readonly timezone = computed(
    () => this.session.school()?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  /** Today as "YYYY-MM-DD" in the school's time zone. */
  readonly today = computed(() => isoDateIn(this.now(), this.timezone()));

  constructor() {
    const tick = () => this.now.set(Date.now());
    const timer = setInterval(tick, 60_000);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    });
  }
}
