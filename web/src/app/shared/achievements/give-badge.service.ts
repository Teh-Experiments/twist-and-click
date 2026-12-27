import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { BadgesApiService } from '../../core/badges-api.service';
import { NotifyService } from '../../core/notify.service';
import { DialogService } from '../dialog.service';
import { openForm } from '../form-dialog/form-dialog.component';
import { SCHOOL_ICON } from './badge.utils';

/** A manager hands a student one of the school's own badges, from any page. */
@Injectable({ providedIn: 'root' })
export class GiveBadgeService {
  private readonly api = inject(BadgesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);

  /** Asks which badge, with an optional note; with a name, the dialog says whose. Says whether it was given. */
  async give(studentId: number, name?: string): Promise<boolean> {
    let badges;
    try {
      badges = (await this.api.list()).badges;
    } catch (err) {
      this.notify.error(err);
      return false;
    }
    if (!badges.length) {
      this.notify.error(null, 'badges.manage.noneYet');
      return false;
    }
    const done = await openForm(this.dialogs, {
      title: name
        ? (this.translate.instant('badges.manage.giveName', { name }) as string)
        : 'badges.manage.give',
      fields: [
        {
          key: 'badge_id',
          label: 'badges.manage.badge',
          type: 'select',
          required: true,
          options: badges.map((b) => ({
            value: b.id,
            label: b.name,
            icon: SCHOOL_ICON[b.icon] ?? 'iconoirStar',
            tone: b.tone,
          })),
        },
        { key: 'note', label: 'badges.manage.note', type: 'text', hint: 'badges.manage.noteHint' },
      ],
      value: { badge_id: badges[0].id },
      save: (v: { badge_id: number; note: string | null }) =>
        this.api.award(Number(v.badge_id), { student_ids: [studentId], note: v.note || null }),
    });
    if (done) this.notify.success('badges.manage.given');
    return !!done;
  }
}
