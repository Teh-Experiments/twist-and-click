import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { NotifyService } from './notify.service';
import { PushService } from './push.service';
import { SessionService } from './session.service';
import { UnsavedService } from '../shared/unsaved/unsaved.service';

/** "Log out", from wherever it is pressed: ends at the login page, or says it failed. */
@Injectable({ providedIn: 'root' })
export class LogoutService {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);
  private readonly push = inject(PushService);
  private readonly unsaved = inject(UnsavedService);

  async logout(): Promise<void> {
    if (!(await this.unsaved.mayLeave())) return;
    try {
      await this.session.logout(this.push.leaving());
    } catch (err) {
      return this.notify.error(err);
    }
    void this.push.leave().catch(() => undefined);
    await this.router.navigateByUrl('/login');
  }
}
