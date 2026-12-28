import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { HolidaysApiService } from '../../../../core/holidays-api.service';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { Holiday } from '../../../../core/school.model';
import { DialogService } from '../../../../shared/dialog.service';
import { openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { countKey } from '../../../../shared/labels.utils';
import { untoldVisitors } from './untold-visitors.utils';

/**
 * Deletes a holiday after asking. When that puts classes back on, it offers to
 * email their students and teachers, who may have been told there was no class, and
 * names the visitors, whom the app can't write to.
 */
@Injectable({ providedIn: 'root' })
export class HolidayRemovalService {
  private readonly api = inject(HolidaysApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  /** Whether it was deleted. */
  async remove(h: Holiday): Promise<boolean> {
    // Deleting works without knowing what comes back.
    const back = await this.api.removal(h.id).catch(() => null);
    const tell = !!back?.mail_configured && back.restored.length > 0;
    const who = untoldVisitors(back, this.language.current());
    const result = await openForm(this.dialogs, {
      title: 'setup.holiday.deleteConfirm',
      intro: who ? this.translate.instant('visitors.untoldDates', { who }) : undefined,
      fields: tell
        ? [{ key: 'notify', label: 'setup.holiday.notifyRestored', type: 'checkbox' }]
        : [],
      value: { notify: true },
      submitLabel: 'common.delete',
      danger: true,
      save: (v: { notify?: boolean }) => this.api.remove(h.id, !!v.notify),
    });
    if (!result) return false;
    const n = result.emails;
    if (n === null) this.notify.success('common.deleted');
    else this.notify.success(countKey('setup.holiday.deletedTold', n), { n });
    return true;
  }
}
