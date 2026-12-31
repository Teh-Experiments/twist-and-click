import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { Term } from '../../../../core/school.model';
import { NotifyService } from '../../../../core/notify.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { askFirst } from '../../../../shared/confirm-dialog/ask-first.utils';
import { confirmRemoval } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { daysBetween } from '../../../../shared/dates.utils';
import { REMOVED } from '../../../../shared/dialog-action.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { countKey } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { priceOptions, schoolMoney } from '../../../../shared/money.utils';
import { RecordListComponent } from '../../../../shared/record-list/record-list.component';
import { MeterComponent } from '../../../../shared/ui/meter/meter.component';
import { UI } from '../../../../shared/ui.imports';
import {
  STATUS_TONE,
  dateStatus,
  formatSpan,
  sortByStatus,
  termGaps,
  termProgress,
  termWeeks,
} from '../setup-records.utils';
import { openTerm } from '../term-dialog/term-dialog.component';
import { openTermPrices } from '../term-prices/term-prices.component';

/**
 * The terms and where each stands: how far the running one is, when the next
 * starts, the gaps no term covers, and what they cost. Past ones fold away.
 */
@Component({
  selector: 'app-terms-tab',
  imports: [UI, RouterLink, MeterComponent, RecordListComponent],
  templateUrl: './terms-tab.component.html',
  styleUrl: './terms-tab.component.scss',
})
export class TermsTabComponent {
  private readonly api = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;
  private readonly notify = inject(NotifyService);

  protected readonly terms = loader(() => this.api.terms());
  private readonly sorted = computed(() => sortByStatus(this.terms.value() ?? [], this.today()));
  protected readonly current = computed(() =>
    this.sorted().filter((t) => this.status(t) !== 'past'),
  );
  protected readonly past = computed(() => this.sorted().filter((t) => this.status(t) === 'past'));
  protected readonly gaps = computed(() => termGaps(this.terms.value() ?? [], this.today()));

  protected readonly span = (r: { starts_on: string; ends_on: string }) =>
    formatSpan(r, this.language.current());
  protected readonly status = (t: Term) => dateStatus(t, this.today());
  protected readonly tone = (t: Term) => STATUS_TONE[this.status(t)];
  protected readonly progress = (t: Term) => termProgress(t, this.today());
  protected readonly weeks = termWeeks;
  protected readonly daysUntil = (iso: string) => daysBetween(this.today(), iso);
  protected readonly count = countKey;
  protected readonly money = schoolMoney();
  protected readonly options = priceOptions;

  /** How many bundles a term offers (it lists one row per bundle and option). */
  protected bundleCount(t: Term): number {
    return new Set(t.bundles.map((b) => b.classes)).size;
  }

  /** A new one is as long as the latest. */
  async add(): Promise<void> {
    const latest = [...(this.terms.value() ?? [])].sort((a, b) =>
      b.starts_on.localeCompare(a.starts_on),
    )[0] as Term | undefined;
    const value = latest && { period: latest.period };
    if (await openTerm(this.dialogs, { value })) await this.terms.reload();
  }

  async edit(term: Term): Promise<void> {
    const saved = await openTerm(this.dialogs, { term, remove: () => this.remove(term) });
    if (saved === REMOVED) this.notify.success('common.deleted');
    if (saved) await this.terms.reload();
  }

  async prices(term: Term): Promise<void> {
    if (await openTermPrices(this.dialogs, term)) await this.terms.reload();
  }

  private async remove(term: Term): Promise<boolean> {
    const question = { title: 'setup.term.deleteConfirm', confirm: 'common.delete' };
    if (!(await confirmRemoval(this.dialogs, question))) return false;
    // Asks again when students would lose something with it, saying what.
    const removed = await askFirst(this.dialogs, question, (yes) =>
      this.api.deleteTerm(term.id, yes),
    );
    return removed !== false;
  }
}
