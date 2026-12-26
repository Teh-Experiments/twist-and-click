import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { EngagementApiService } from '../core/engagement-api.service';
import { NotifyService } from '../core/notify.service';
import { Term } from '../core/school.model';
import { DialogService } from './dialog.service';
import { openForm } from './form-dialog/form-dialog.component';
import { countKey } from './labels.utils';
import { chunk } from './lists.utils';

/** Students per call: what the endpoint takes at once. */
const PER_CALL = 100;

/** Emails students a reminder to sign up for a term, after asking for an optional note. */
@Injectable({ providedIn: 'root' })
export class RenewalRemindersService {
  private readonly engagement = inject(EngagementApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);

  /** Whether they were sent; false when the dialog was closed. */
  async send(term: Pick<Term, 'id' | 'name'>, studentIds: number[]): Promise<boolean> {
    const left = [...studentIds];
    let sent = 0;
    const done = await openForm(this.dialogs, {
      title: this.translate.instant('students.remind.title', { term: term.name }),
      fields: [
        {
          key: 'note',
          label: 'students.remind.note',
          type: 'text',
          hint: this.translate.instant(countKey('students.remind.hint', left.length), {
            n: left.length,
          }),
        },
      ],
      submitLabel: 'common.send',
      // Each part sent leaves the list, so trying again after an error sends only the rest.
      save: async (v: { note: string | null }) => {
        for (const part of chunk(left, PER_CALL)) {
          sent += (await this.engagement.remindToRenew(term.id, part, v.note?.trim() || null)).sent;
          left.splice(0, part.length);
        }
      },
    });
    if (!done) return false;
    this.notify.success(countKey('students.remind.sent', sent), { n: sent });
    return true;
  }
}
