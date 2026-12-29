import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { RosterSession, SessionVisitor, VisitorInput } from '../../core/school.model';
import { LanguageService } from '../../core/language.service';
import { SessionService } from '../../core/session.service';
import { askFirst } from '../confirm-dialog/ask-first.utils';
import { confirm } from '../confirm-dialog/confirm-dialog.component';
import { DialogService } from '../dialog.service';
import { FormDialogField, openForm } from '../form-dialog/form-dialog.component';
import { countKey } from '../labels.utils';
import { formatMoney } from '../money.utils';

/**
 * Writes down someone who comes to one class date only, without an account,
 * for a manager or a teacher. A full room is said, never a reason to refuse:
 * whoever is at the desk decides.
 */
@Injectable({ providedIn: 'root' })
export class SessionVisitorsService {
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);

  /** Answers whether someone was added. A manager is asked what they pay too. */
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
        ...(s.visit_price === undefined ? [] : [this.price(s.visit_price)]),
        {
          key: 'note',
          label: 'visitors.note',
          type: 'text',
          maxLength: 200,
          hint: 'visitors.noteHint',
        },
      ],
      submitLabel: 'visitors.add',
      // The name of a student of the class is asked about; a "no" goes back to the form.
      save: async (v: VisitorInput) => {
        const visitor = { ...v, note: v.note || null };
        const question = {
          title: 'visitors.sameName',
          confirm: 'visitors.addAnyway',
          tone: 'default',
        } as const;
        const answer = await askFirst(this.dialogs, question, (confirmed) =>
          save(confirmed ? { ...visitor, confirm: true } : visitor),
        );
        return answer !== false;
      },
    });
    return !!added;
  }

  /** Changes what a visitor pays. Answers whether it was saved. */
  async changePrice(
    s: RosterSession,
    visitor: SessionVisitor,
    save: (price: number | null) => Promise<unknown>,
  ): Promise<boolean> {
    const saved = await openForm(this.dialogs, {
      title: this.translate.instant('visitors.changePrice', { name: visitor.name }),
      fields: [this.price(s.visit_price ?? null)],
      value: { price: visitor.price },
      save: async (v: { price: number | null }) => {
        await save(v.price);
      },
    });
    return !!saved;
  }

  /** An amount in the school's currency. */
  money(amount: number): string {
    return formatMoney(amount, this.session.school()?.currency ?? 'EUR', this.language.current());
  }

  /** What they pay: it can stay empty when the class has a price for a single class. */
  private price(ofClass: number | null): FormDialogField {
    return {
      key: 'price',
      label: 'visitors.price',
      type: 'price',
      required: ofClass === null,
      hint:
        ofClass === null
          ? 'visitors.priceNeeded'
          : this.translate.instant('visitors.priceOfClass', { price: this.money(ofClass) }),
    };
  }

  /** Asks before taking one off the list. */
  confirmRemoval(visitor: SessionVisitor): Promise<boolean> {
    return confirm(this.dialogs, {
      title: 'visitors.remove',
      message: this.translate.instant('visitors.removeConfirm', { name: visitor.name }),
      confirm: 'visitors.remove',
    });
  }

  /** What adding someone does and, when the class is full, that they go over its limit. */
  private about(s: RosterSession): string {
    const text = this.translate.instant('visitors.help') as string;
    const limit = s.limit;
    const coming = s.counts.coming.total;
    if (limit == null || coming < limit) return text;
    const full = this.translate.instant(countKey('visitors.full', coming), { n: coming, limit });
    return `${text} ${full}`;
  }
}
