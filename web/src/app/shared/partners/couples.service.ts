import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { CouplesApiService } from '../../core/couples-api.service';
import { EnrolmentsApiService } from '../../core/enrolments-api.service';
import { NotifyService } from '../../core/notify.service';
import { SchoolClockService } from '../../core/school-clock.service';
import { ClassSummary, DanceRole, Enrolment } from '../../core/school.model';
import { askFirst } from '../confirm-dialog/ask-first.utils';
import { confirm, confirmRemoval } from '../confirm-dialog/confirm-dialog.component';
import { DialogService } from '../dialog.service';
import { isOver } from '../enrolment.utils';
import { openForm } from '../form-dialog/form-dialog.component';
import {
  PartnerDialogComponent,
  PartnerDialogData,
} from './partner-dialog/partner-dialog.component';

/**
 * What managers do with a student's partner in a class, the same in
 * Enrolments and on the student's page: choose or change them, change a role
 * that has to go with theirs, and take out one or both.
 */
@Injectable({ providedIn: 'root' })
export class CouplesService {
  private readonly api = inject(EnrolmentsApiService);
  private readonly couples = inject(CouplesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);
  private readonly clock = inject(SchoolClockService);
  private readonly notify = inject(NotifyService);

  /** Opens the student's partner in the class; true when it changed. */
  async edit(e: Enrolment, danceClass: ClassSummary, name: string): Promise<boolean> {
    const data: PartnerDialogData = { enrolment: e, danceClass, name };
    return (await this.dialogs.open<boolean>(PartnerDialogComponent, data)) === true;
  }

  /**
   * Changes a role. When it would be the same as their partner's, offers to
   * swap the two. False when the manager leaves it as it was.
   */
  async changeRole(e: Enrolment, role: DanceRole): Promise<boolean> {
    try {
      await this.api.changeRole(e.id, role);
      return true;
    } catch (err) {
      const clash = err instanceof HttpErrorResponse && err.error?.errors?.role;
      if (!e.partner || !clash) throw err;
      const swap = await confirm(this.dialogs, {
        title: this.translate.instant('partners.swapTitle', { name: e.partner.name }),
        message: 'partners.swapHelp',
        confirm: 'partners.swap',
      });
      if (swap) await this.couples.swapRoles(e.partner.couple_id);
      return swap;
    }
  }

  /**
   * Takes a student out of the class from its next date, after asking; with a
   * partner, also whether they leave too. One that is already over is deleted,
   * which takes them out of the classes they were in, so that is asked: at
   * once, or when the API says they had already left. Says what was done;
   * false when cancelled.
   */
  async remove(e: Enrolment, name: string): Promise<boolean> {
    const left = await this.takeOut(e, name);
    // Past classes keep someone who only leaves.
    if (left) this.notify.success(left.ended ? 'enrolments.endedToast' : 'common.deleted');
    return !!left;
  }

  private async takeOut(e: Enrolment, name: string): Promise<{ ended: boolean } | null> {
    const over = isOver(e, this.clock.today());
    const title = this.translate.instant('enrolments.removeConfirm', { name });
    if (e.partner && !over) return this.removeCouple(e, title);
    const sure = await confirmRemoval(this.dialogs, {
      title: over ? 'enrolments.deleteEndedConfirm' : title,
      message: over ? 'enrolments.deleteEndedHelp' : 'enrolments.removeHelp',
      confirm: over ? undefined : 'enrolments.remove',
    });
    return sure ? this.unenrol(e, { confirm: over }) : null;
  }

  private async removeCouple(e: Enrolment, title: string): Promise<{ ended: boolean } | null> {
    const saved = await openForm(this.dialogs, {
      title,
      fields: [
        {
          key: 'both',
          label: this.translate.instant('partners.removeBoth', { name: e.partner!.name }),
          type: 'checkbox',
          hint: 'partners.removeHint',
        },
      ],
      submitLabel: 'enrolments.remove',
      danger: true,
      save: ({ both }: { both: boolean }) => this.unenrol(e, { withPartner: both }),
    });
    return typeof saved === 'object' ? saved : null;
  }

  private async unenrol(
    e: Enrolment,
    how: { withPartner?: boolean; confirm?: boolean },
  ): Promise<{ ended: boolean } | null> {
    const answer = await askFirst(
      this.dialogs,
      { title: 'enrolments.deleteEndedConfirm' },
      (sure) => this.api.unenrol(e.id, sure ? { ...how, confirm: true } : how),
    );
    return answer === false ? null : { ended: !!answer?.ended };
  }
}
