import { Component, computed, inject, input } from '@angular/core';
import { AddressService } from '../../../../core/address.service';
import { LanguageService } from '../../../../core/language.service';
import { classStatsShowResource } from '@api/class-stats/class-stats.resource';
import { termsIndexResource } from '@api/term/term.resource';
import type { ClassStatsShow200SessionsItem } from '@api/api.schemas';
import { FORM } from '../../../../shared/form.imports';
import { lastValue } from '../../../../shared/resource.utils';
import { UI } from '../../../../shared/ui.imports';
import { StatsTableComponent } from '../../../../shared/stats-table/stats-table.component';
import { StatsSort } from '../../../../shared/stats-table/stats-table.model';
import { StatsExportService } from '../stats-export.service';
import { StatsService } from '../stats.service';
import { ClassStatsService } from './class-stats.service';
import { optionsFrom } from '../../../../shared/forms/select/select.utils';
import { countKey } from '../../../../shared/labels.utils';

/**
 * Statistics of one weekly class in a term: headline figures, every session
 * held (absences, balance, open spots), every student enrolled with their own
 * attendance, and who came from other classes to cover open spots, each in
 * the standard statistics table.
 */
@Component({
  selector: 'app-class-stats-page',
  imports: [UI, FORM, StatsTableComponent],
  templateUrl: './class-stats.component.html',
  styleUrl: './class-stats.component.scss',
})
export class ClassStatsComponent {
  protected readonly countKey = countKey;
  private readonly address = inject(AddressService);
  protected readonly statsService = inject(StatsService);
  protected readonly statsExport = inject(StatsExportService);
  private readonly columns = inject(ClassStatsService);
  private readonly language = inject(LanguageService);

  /** From the route. */
  readonly id = input.required<string>();
  /** The term from the address (?term=). */
  readonly term = input<string>();

  private readonly loadedTerms = termsIndexResource();
  protected readonly terms = computed(() =>
    this.loadedTerms.hasValue() ? this.loadedTerms.value() : [],
  );
  /** The class in the address, in the term it says or the current one. */
  private readonly loadedDetail = classStatsShowResource(
    computed(() => Number(this.id())),
    computed(() => ({ term_id: Number(this.term()) || undefined })),
  );
  /** The term on screen stays, dimmed, while another one is on its way. */
  protected readonly detail = lastValue(this.loadedDetail, { whileLoading: true });
  protected readonly loading = this.loadedDetail.isLoading;
  protected readonly termId = computed(
    () => (Number(this.term()) || this.detail()?.term.id) ?? null,
  );
  protected readonly error = computed(() => this.loadedDetail.error() ?? this.loadedTerms.error());
  protected readonly failed = computed(() => !!this.error());
  protected readonly termOptions = computed(() =>
    optionsFrom(
      this.terms(),
      (t) => t.id,
      (t) => t.name,
    ),
  );
  protected readonly mostAbsences: StatsSort = { key: 'absences', dir: 'desc' };
  protected readonly mostSpots: StatsSort = { key: 'taken', dir: 'desc' };

  // The columns follow the language, for dates and role names.
  protected readonly sessionColumns = computed(() => {
    const d = this.detail();
    this.language.follow();
    return d ? this.columns.sessionColumns(d) : [];
  });
  protected readonly studentColumns = computed(() => {
    const d = this.detail();
    this.language.follow();
    return d ? this.columns.studentColumns(d) : [];
  });
  protected readonly covererColumns = computed(() => {
    const d = this.detail();
    return d ? this.columns.covererColumns(d) : [];
  });
  protected readonly sessionKey = (s: ClassStatsShow200SessionsItem) => s.id;
  protected readonly studentKey = (s: { user_id: number }) => s.user_id;

  protected readonly title = computed(() => {
    const d = this.detail();
    return d ? this.statsService.classLabel(d.class) : '';
  });

  protected retry(): void {
    this.loadedTerms.reload();
    this.loadedDetail.reload();
  }

  /** The address says which term to load. */
  protected pick(term: number | null): void {
    this.address.write({ term });
  }
}
