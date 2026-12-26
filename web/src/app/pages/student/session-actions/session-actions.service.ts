import { Injectable, inject } from '@angular/core';
import { AvailableSpot, StudentSession } from '../../../core/school.model';
import { StudentApiService } from '../../../core/student-api.service';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../shared/dialog.service';
import { StudentCalendarService } from '../calendar/student-calendar.service';
import { actionRunner } from '../../../shared/action-runner.utils';

/**
 * What a student can do about one date of a class, from Home or My classes:
 * say they can't come, take that back, and take or give back an open spot. Each
 * answers whether something was sent, so the page knows to load again.
 */
@Injectable({ providedIn: 'root' })
export class SessionActionsService {
  private readonly api = inject(StudentApiService);
  private readonly dialogs = inject(DialogService);
  private readonly calendar = inject(StudentCalendarService);

  private readonly action = actionRunner();
  readonly busy = this.action.busy;

  async report(s: StudentSession, timezone: string): Promise<boolean> {
    const ok = await confirm(this.dialogs, {
      title: this.calendar.reportTitle(s),
      message: this.calendar.reportMessage(s, timezone),
      confirm: 'absences.confirm',
    });
    return ok && this.send(() => this.api.reportAbsence(s.id), 'absences.reported');
  }

  withdraw(s: StudentSession): Promise<boolean> {
    return this.send(() => this.api.withdrawAbsence(s.id), 'absences.withdrawn');
  }

  /** Asks first: which class it is, and that it uses no recovery. */
  async take(spot: AvailableSpot): Promise<boolean> {
    const ok = await confirm(this.dialogs, {
      title: this.calendar.takeTitle(spot),
      message: 'spots.takeHelp',
      confirm: 'spots.takeIt',
    });
    return ok && this.send(() => this.api.takeSpot(spot.id), 'spots.taken');
  }

  async release(s: { id: number }): Promise<boolean> {
    const ok = await confirm(this.dialogs, {
      title: 'spots.release',
      message: 'spots.releaseConfirm',
      confirm: 'spots.release',
    });
    return ok && this.send(() => this.api.releaseMySpot(s.id), 'spots.released');
  }

  /** Runs one change and says how it went; true either way, as a refusal means the page is out of date. */
  async send(action: () => Promise<unknown>, done: string): Promise<boolean> {
    await this.action.run(action, done);
    return true;
  }
}
