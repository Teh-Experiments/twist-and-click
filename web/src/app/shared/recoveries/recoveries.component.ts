import { Component, computed, inject, input, output } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../core/language.service';
import { NotifyService } from '../../core/notify.service';
import { RecoveryInput, RecoverySummary, RecoveryUse } from '../../core/school.model';
import { DialogService } from '../dialog.service';
import { addDays, formatDate } from '../dates.utils';
import { openForm } from '../form-dialog/form-dialog.component';
import { countKey } from '../labels.utils';
import { UI } from '../ui.imports';
import { SchoolClockService } from '../../core/school-clock.service';
import { actionRunner } from '../action-runner.utils';

/**
 * A student's recoveries: how many were earned, used and lost, the school's
 * expiry rule, a warning when one is about to expire, the ones still available
 * with their last day, the ones used and the ones that a class cancelled by
 * the school took away. Given `use` and `undo` (managers),
 * it also marks one as used and undoes a use.
 */
@Component({
  selector: 'app-recoveries',
  imports: [UI],
  templateUrl: './recoveries.component.html',
  styleUrl: './recoveries.component.scss',
})
export class RecoveriesComponent {
  readonly summary = input.required<RecoverySummary>();
  /** Marks one as used; only managers get it. */
  readonly use = input<((input: RecoveryInput) => Promise<RecoverySummary>) | null>(null);
  /** Undoes a use; only managers get it. */
  readonly undo = input<((id: number) => Promise<RecoverySummary>) | null>(null);
  /** Written for the student ("you") or for a manager looking at a student. */
  readonly forStudent = input(false);
  /** The summary after a change. */
  readonly changed = output<RecoverySummary>();

  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;
  protected readonly countKey = countKey;

  private readonly today = inject(SchoolClockService).today;

  /** With its year when it is not this one, so a slip in it is seen. */
  private date(iso: string): string {
    return formatDate(iso, this.language.current(), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(iso.slice(0, 4) === this.today().slice(0, 4) ? {} : { year: 'numeric' }),
    });
  }

  protected readonly uses = computed(() =>
    this.summary().recovery_uses.map((u) => ({ ...u, date: this.date(u.used_on) })),
  );

  protected readonly cancelled = computed(() =>
    this.summary().cancelled_recoveries.map((c) => ({ ...c, date: this.date(c.date) })),
  );

  /** Available recoveries with their dates written out; only worth listing when they expire. */
  protected readonly available = computed(() =>
    this.summary().recovery_days
      ? this.summary().available_recoveries.map((r) => ({
          ...r,
          missed: this.date(r.date),
          until: r.expires_on ? this.date(r.expires_on) : '',
        }))
      : [],
  );

  /** The warning for recoveries with less than two days left, or null. */
  protected readonly soon = computed(() => {
    const soon = this.summary().available_recoveries.filter((r) => r.expires_soon);
    if (!soon.length) return null;
    const first = soon[0].expires_on!;
    const when =
      first <= this.today() ? 'today' : first === addDays(this.today(), 1) ? 'tomorrow' : 'date';
    return {
      key: soon.length === 1 ? 'recoveries.soonOne' : 'recoveries.soonMany',
      params: {
        n: soon.length,
        when: this.translate.instant('recoveries.when.' + when, { date: this.date(first) }),
      },
    };
  });

  async markUsed(): Promise<void> {
    const use = this.use()!;
    const saved = await openForm(this.dialogs, {
      title: 'recoveries.useTitle',
      fields: [
        { key: 'used_on', label: 'recoveries.usedOn', type: 'date', required: true },
        { key: 'note', label: 'recoveries.note', type: 'text', hint: 'recoveries.noteHint' },
      ],
      value: { used_on: this.today() },
      save: (v: RecoveryInput) => use({ used_on: v.used_on, note: v.note || null }),
    });
    if (saved) {
      this.notify.success('recoveries.marked');
      this.changed.emit(saved);
    }
  }

  async remove(u: RecoveryUse): Promise<void> {
    await this.action.run(
      async () => this.changed.emit(await this.undo()!(u.id)),
      'recoveries.undone',
    );
  }
}
