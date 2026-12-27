import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { LanguageService } from '../../../core/language.service';
import { SetupApiService } from '../../../core/setup-api.service';
import { StatsApiService } from '../../../core/stats-api.service';
import { ClassStats, StudentAttendance, TermStats } from '../../../core/school.model';
import { weekdayNames } from '../../../shared/dates.utils';
import { loader } from '../../../shared/loader.utils';
import { StatsTableComponent } from '../../../shared/stats-table/stats-table.component';
import { StatsSort } from '../../../shared/stats-table/stats-table.model';
import { FORM } from '../../../shared/form.imports';
import { countKey } from '../../../shared/labels.utils';
import { UI } from '../../../shared/ui.imports';
import { LineChartComponent, LinePoint } from '../../../shared/ui/line-chart/line-chart.component';
import { IncomeStatsComponent } from './income/income-stats.component';
import { StatsExportService } from './stats-export.service';
import { StatsService } from './stats.service';
import { optionsFrom } from '../../../shared/forms/select/select.utils';

/**
 * Term statistics: three headline figures, attendance week by week, then
 * attendance per class (weakest first), student attendance (absences and
 * open spots taken, most absences first) and enrolments across terms, all in the standard statistics table. A class opens its own
 * statistics and a student their statistics tab. Each list downloads as CSV.
 * The Income tab shows the money the school can expect (IncomeStatsComponent).
 */
@Component({
  selector: 'app-stats-page',
  imports: [
    UI,
    FORM,
    HlmTabsImports,
    LineChartComponent,
    StatsTableComponent,
    IncomeStatsComponent,
  ],
  templateUrl: './stats.component.html',
  styleUrl: './stats.component.scss',
})
export class StatsComponent {
  protected readonly countKey = countKey;
  private readonly setupApi = inject(SetupApiService);
  private readonly statsApi = inject(StatsApiService);
  private readonly statsService = inject(StatsService);
  private readonly statsExport = inject(StatsExportService);
  private readonly router = inject(Router);

  /** The term from the address (?term=), so coming back from a class keeps it. */
  readonly term = input<string>();
  /** The tab (?view=): attendance, or income with its year (?year=). */
  readonly view = input<string>();
  readonly year = input<string>();
  readonly top = input<string>();
  protected readonly tab = computed(() => (this.view() === 'income' ? 'income' : 'attendance'));
  protected readonly language = inject(LanguageService);

  private readonly loadedTerms = loader(
    () => true,
    () => this.setupApi.terms(),
  );
  protected readonly terms = computed(() => this.loadedTerms.value() ?? []);
  /** The statistics of the term in the address, or of the current one. */
  private readonly loadedStats = loader(
    () => Number(this.term()) || undefined,
    (id) => this.statsApi.stats(id),
    { keep: true },
  );
  protected readonly stats = computed(() => this.loadedStats.value() ?? null);
  protected readonly loading = this.loadedStats.loading;
  protected readonly termId = computed(
    () => (Number(this.term()) || this.stats()?.term.id) ?? null,
  );
  /** A school with no term yet has no statistics either. */
  protected readonly noTerms = computed(() => this.loadedTerms.value()?.length === 0);
  protected readonly failed = computed(
    () => this.loadedStats.failed() || this.loadedTerms.failed(),
  );
  protected readonly termOptions = computed(() =>
    optionsFrom(
      this.terms(),
      (t) => t.id,
      (t) => t.name,
    ),
  );
  protected readonly weekdays = computed(() => weekdayNames(this.language.current()));

  protected readonly weakestFirst: StatsSort = { key: 'attendance', dir: 'asc' };
  protected readonly mostAbsences: StatsSort = { key: 'absences', dir: 'desc' };

  // The columns follow the language, for the day names and decimals.
  protected readonly classColumns = computed(() => {
    this.language.current();
    return this.statsService.classColumns(this.stats()?.term.id ?? 0);
  });
  protected readonly studentColumns = computed(() =>
    this.statsService.studentColumns(this.stats()?.term.id ?? 0),
  );
  protected readonly enrolmentColumns = computed(() => {
    const st = this.stats();
    return st ? this.statsService.enrolmentColumns(st) : [];
  });

  protected readonly classKey = (c: ClassStats) => c.class.id;
  protected readonly studentKey = (s: StudentAttendance) => s.user_id;
  protected readonly enrolmentKey = (r: TermStats['enrolments']['rows'][number]) => r.class.id;

  protected readonly weekPoints = computed<LinePoint[]>(() => {
    this.language.current();
    return this.statsService.weekPoints(this.stats());
  });

  protected retry(): void {
    void this.loadedTerms.reload();
    void this.loadedStats.reload();
  }

  /** The address says which term to load. */
  protected pick(term: number | null): void {
    this.router.navigate([], {
      queryParams: { term },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected select(view: string): void {
    if (view === this.tab()) return;
    this.router.navigate([], {
      queryParams: { view: view === 'income' ? 'income' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected pct(v: number | null): string {
    return this.statsService.pct(v);
  }

  exportClasses(st: TermStats): void {
    this.statsExport.exportClasses(st);
  }

  exportStudents(st: TermStats): void {
    this.statsExport.exportStudents(st);
  }

  exportEnrolments(st: TermStats): void {
    this.statsExport.exportEnrolments(st);
  }
}
