import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { StatsApiService } from '../../../../core/stats-api.service';
import { ClassSessionStats, ClassStatsDetail } from '../../../../core/school.model';
import { FORM } from '../../../../shared/form.imports';
import { loader } from '../../../../shared/loader.utils';
import { UI } from '../../../../shared/ui.imports';
import { StatsTableComponent } from '../../../../shared/stats-table/stats-table.component';
import { StatsSort } from '../../../../shared/stats-table/stats-table.model';
import { StatsExportService } from '../stats-export.service';
import { StatsDetailService } from '../stats-detail.service';
import { StatsService } from '../stats.service';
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
  private readonly setupApi = inject(SetupApiService);
  private readonly statsApi = inject(StatsApiService);
  private readonly router = inject(Router);
  private readonly statsService = inject(StatsService);
  private readonly statsExport = inject(StatsExportService);
  private readonly statsDetail = inject(StatsDetailService);
  private readonly language = inject(LanguageService);

  /** From the route. */
  readonly id = input.required<string>();
  /** The term from the address (?term=). */
  readonly term = input<string>();

  private readonly loadedTerms = loader(
    () => true,
    () => this.setupApi.terms(),
  );
  protected readonly terms = computed(() => this.loadedTerms.value() ?? []);
  /** The class in the address, in the term it says or the current one. */
  private readonly loadedDetail = loader(
    () => `${this.id()}:${Number(this.term()) || ''}`,
    () => this.statsApi.classStats(Number(this.id()), Number(this.term()) || undefined),
    { keep: true },
  );
  protected readonly detail = computed(() => this.loadedDetail.value() ?? null);
  protected readonly loading = this.loadedDetail.loading;
  protected readonly termId = computed(
    () => (Number(this.term()) || this.detail()?.term.id) ?? null,
  );
  protected readonly failed = computed(
    () => this.loadedDetail.failed() || this.loadedTerms.failed(),
  );
  protected readonly error = computed(() => this.loadedDetail.error() ?? this.loadedTerms.error());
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
    this.language.current();
    return d ? this.statsDetail.sessionColumns(d) : [];
  });
  protected readonly studentColumns = computed(() => {
    const d = this.detail();
    this.language.current();
    return d ? this.statsDetail.classStudentColumns(d) : [];
  });
  protected readonly covererColumns = computed(() => {
    const d = this.detail();
    return d ? this.statsDetail.covererColumns(d) : [];
  });
  protected readonly sessionKey = (s: ClassSessionStats) => s.id;
  protected readonly studentKey = (s: { user_id: number }) => s.user_id;

  protected readonly title = computed(() => {
    const d = this.detail();
    return d ? this.statsService.classLabel(d.class) : '';
  });

  protected retry(): void {
    void this.loadedTerms.reload();
    void this.loadedDetail.reload();
  }

  /** The address says which term to load. */
  protected pick(term: number | null): void {
    this.router.navigate([], { queryParams: { term }, replaceUrl: true });
  }

  protected pct(v: number | null): string {
    return this.statsService.pct(v);
  }

  exportSessions(d: ClassStatsDetail): void {
    this.statsExport.exportClassSessions(d);
  }

  exportStudents(d: ClassStatsDetail): void {
    this.statsExport.exportClassStudents(d);
  }

  exportCoverers(d: ClassStatsDetail): void {
    this.statsExport.exportClassCoverers(d);
  }
}
