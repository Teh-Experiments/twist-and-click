import { Component, computed, inject, signal } from '@angular/core';
import { form, required, validate } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { StudentApiService } from '../../../../core/student-api.service';
import { addDays, formatDate } from '../../../../shared/dates.utils';
import { holdDialogWhile, injectDialogRef } from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { countKey } from '../../../../shared/labels.utils';
import { SchoolContactComponent } from '../../../../shared/school-contact/school-contact.component';
import { UI } from '../../../../shared/ui.imports';
import {
  AbsenceUse,
  AwayDate,
  LONG_DAYS,
  MAX_DAYS,
  awayDates,
  firstPicks,
  onPause,
  overLimit,
  partnersTold,
} from '../away.utils';
import { loader } from '../../../../shared/loader.utils';

/**
 * "I'll be away": the first and last day, then the classes in between, each
 * with whether the notice is in time and a tick to leave it out. One button
 * tells the school about all of them. Closes with true once sent.
 */
@Component({
  selector: 'app-away-dialog',
  // Large text on a phone: shrink to the dialog instead of running off its side.
  host: { class: 'flex min-w-0 flex-col gap-6' },
  imports: [UI, FORM, HlmDialogImports, SchoolContactComponent],
  templateUrl: './away-dialog.component.html',
  styleUrl: './away-dialog.component.scss',
})
export class AwayDialogComponent {
  private readonly api = inject(StudentApiService);
  private readonly clock = inject(SchoolClockService);
  private readonly language = inject(LanguageService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  protected readonly ref = injectDialogRef<boolean>();
  protected readonly held = holdDialogWhile(() => this.form().submitting());
  protected readonly countKey = countKey;
  protected readonly today = this.clock.today;

  private readonly model = signal({ from: '', until: '' });
  protected readonly error = signal('');
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.from);
      required(p.until);
      validate(p.until, ({ value, valueOf }) => {
        const from = valueOf(p.from);
        if (!from || !value()) return null;
        if (value() < from || value() < this.today()) return { kind: 'awayOrder' };
        return value() > addDays(from, MAX_DAYS - 1) ? { kind: 'awayTooLong' } : null;
      });
    },
    { submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.send()) } },
  );

  /** The days asked for, once both are filled in and make sense. */
  private readonly range = computed(() =>
    this.form().valid() ? `${this.model().from} ${this.model().until}` : null,
  );
  /** Their classes on those days; null until the days are chosen. */
  protected readonly asked = loader(
    () => this.range(),
    async (range) => {
      if (!range) return null;
      const [from, until] = range.split(' ') as [string, string];
      const res = await this.api.sessions(from, until);
      const now = this.clock.now();
      return {
        dates: awayDates(res.data, now),
        paused: onPause(res.data, now),
        use: res.absence_limit ?? null,
      };
    },
  );
  protected readonly loading = computed(() => !!this.range() && this.asked.loading());
  protected readonly dates = computed<AwayDate[] | null>(() => this.asked.value()?.dates ?? null);
  private readonly use = computed<AbsenceUse>(() => this.asked.value()?.use ?? null);
  /** The classes they ticked or unticked themselves: that stays when the days change, or when the list comes again. */
  private readonly chosen = signal<ReadonlyMap<number, boolean>>(new Map());
  protected readonly picked = computed<ReadonlySet<number>>(() => {
    const dates = this.dates() ?? [];
    const picked = firstPicks(dates, this.use());
    for (const { session, state } of dates) {
      const on = this.chosen().get(session.id);
      if (state !== 'open' || on === undefined) continue;
      if (on) picked.add(session.id);
      else picked.delete(session.id);
    }
    return picked;
  });

  protected readonly max = computed(() => this.use()?.max ?? 0);
  protected readonly over = computed(() =>
    overLimit(this.dates() ?? [], this.picked(), this.use()),
  );
  /** Some class can't be told about here: the term's absences don't stretch to all of them. */
  protected readonly short = computed(() => {
    const open = (this.dates() ?? []).filter((d) => d.state === 'open');
    return (
      this.over() ||
      (this.dates() ?? []).some((d) => d.state === 'limit') ||
      overLimit(open, new Set(open.map((d) => d.session.id)), this.use())
    );
  });
  protected readonly late = computed(
    () => (this.dates() ?? []).filter((d) => this.picked().has(d.session.id) && !d.inTime).length,
  );
  /** Recoveries used before earning them: the notices in time make up for them, and stay. */
  protected readonly owed = computed(() =>
    (this.dates() ?? []).some(
      (d) => d.inTime && !!d.session.recovery_owed && this.picked().has(d.session.id),
    ),
  );
  protected readonly partners = computed(() =>
    new Intl.ListFormat(this.language.current()).format(
      partnersTold(this.dates() ?? [], this.picked()),
    ),
  );
  protected readonly long = computed(() => {
    const { from, until } = this.model();
    return !!this.range() && until >= addDays(from, LONG_DAYS - 1);
  });

  protected label(d: AwayDate): string {
    return formatDate(d.session.date, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }

  protected toggle(id: number, on: boolean): void {
    this.chosen.update((chosen) => new Map(chosen).set(id, on));
  }

  private async send(): Promise<void> {
    const ids = [...this.picked()];
    if (!ids.length || this.over()) return;
    let late = 0;
    try {
      late = (await this.api.reportAbsences(ids)).late;
    } catch (err) {
      // A class may have moved or gone meanwhile: show them as they are now, beside why it was refused.
      void this.asked.reload();
      throw err;
    }
    this.notify.success(countKey('away.sent', ids.length), { n: ids.length });
    // A deadline passed since the list was shown, so it did not say so.
    if (late > this.late()) this.notify.success('away.turnedLate');
    this.ref.close(true);
  }
}
