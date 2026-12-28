import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { RosterSession, SessionVisitor, VisitorInput } from '../../core/school.model';
import { confirm } from '../confirm-dialog/confirm-dialog.component';
import { DialogService } from '../dialog.service';
import { FormDialogField, openForm } from '../form-dialog/form-dialog.component';
import { countKey } from '../labels.utils';

/**
 * Writes down someone who comes to one class date only, without an account,
 * for a manager or a teacher. A full room is said, never a reason to refuse:
 * whoever is at the desk decides.
 */
@Injectable({ providedIn: 'root' })
export class SessionVisitorsService {
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);

  /** Answers whether someone was added. */
  async add(s: RosterSession, save: (visitor: VisitorInput) => Promise<unknown>): Promise<boolean> {
    const { partnered } = s.class.discipline;
    const role: FormDialogField = {
      key: 'role',
      label: 'visitors.role',
      type: 'select',
      required: true,
      options: (['leader', 'follower', 'both'] as const).map((value) => ({
        value,
        label: 'roles.' + value,
      })),
    };
    const added = await openForm(this.dialogs, {
      title: 'visitors.addTitle',
      fields: [
        {
          key: 'name',
          label: 'visitors.name',
          type: 'text',
          required: true,
          maxLength: 120,
          hint: this.about(s),
        },
        ...(partnered ? [role] : []),
        {
          key: 'note',
          label: 'visitors.note',
          type: 'text',
          maxLength: 200,
          hint: 'visitors.noteHint',
        },
      ],
      submitLabel: 'visitors.add',
      save: async (v: VisitorInput) => {
        await save({ ...v, note: v.note || null });
      },
    });
    return !!added;
  }

  /** Asks before taking one off the list. */
  confirmRemoval(visitor: SessionVisitor): Promise<boolean> {
    return confirm(this.dialogs, {
      title: 'visitors.remove',
      message: this.translate.instant('visitors.removeConfirm', { name: visitor.name }),
      confirm: 'visitors.remove',
    });
  }

  /** What adding someone does and, when the room is full, that they go over its places. */
  private about(s: RosterSession): string {
    const text = this.translate.instant('visitors.help') as string;
    const places = s.room_capacity;
    const coming = s.counts.coming.total;
    if (places == null || coming < places) return text;
    const full = this.translate.instant(countKey('visitors.full', coming), { n: coming, places });
    return `${text} ${full}`;
  }
}
