import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { LanguageService } from '../../../../../core/language.service';
import { SetupApiService } from '../../../../../core/setup-api.service';
import { StatsApiService } from '../../../../../core/stats-api.service';
import { Student, StudentStats } from '../../../../../core/school.model';
import { StatsTableComponent } from '../../../../../shared/stats-table/stats-table.component';
import { StatsSort } from '../../../../../shared/stats-table/stats-table.model';
import { FORM } from '../../../../../shared/form.imports';
import { loader } from '../../../../../shared/loader.utils';
import { countKey } from '../../../../../shared/labels.utils';
import { UI } from '../../../../../shared/ui.imports';
import { LineChartComponent } from '../../../../../shared/ui/line-chart/line-chart.component';
import { MeterComponent } from '../../../../../shared/ui/meter/meter.component';
import { StatsExportService } from '../../../stats/stats-export.service';
import { StatsDetailService } from '../../../stats/stats-detail.service';
import { StatsService } from '../../../stats/stats.service';
import { optionsFrom } from '../../../../../shared/forms/select/select.utils';
import { SelectOption } from '../../../../../shared/forms/select/select.component';

type Choice = number | 'all';

/**
 * The Statistics tab of a student: for a term or all terms, their attendance,
 * absences, open spots covered and recoveries; their classes in the standard
 * statistics table; attendance week by week; the spots they covered; and the
 * school's absence limit as it stands for them. The term is kept in the
 * address. The terms and classes they have been in are on the History tab.
 */
@Component({
  selector: 'app-student-stats',
  imports: [UI, FORM, StatsTableComponent, LineChartComponent, MeterComponent],
  templateUrl: './student-stats.component.html',
  styleUrl: './student-stats.component.scss',
})
export class StudentStatsComponent {
  protected readonly countKey = countKey;
  private readonly setupApi = inject(SetupApiService);
  private readonly statsApi = inject(StatsApiService);
  private readonly router = inject(Router);
  private readonly statsService = inject(StatsService);
  private readonly statsExport = inject(StatsExportService);
  private readonly statsDetail = inject(StatsDetailService);
  protected readonly language = inject(LanguageService);

  readonly student = input.required<Student>();
  /** Recoveries available now, from the Details tab. */
  readonly recoveries = input<number | null>(null);
  /** From the address: a term id, "all", or nothing for the current term. */
  readonly term = input<string>();

  private readonly loadedTerms = loader(
    () => true,
    () => this.setupApi.terms(),
  );
  protected readonly terms = computed(() => this.loadedTerms.value() ?? []);
  /** The term in the address, "all", or nothing for the current one. */
  private readonly asked = computed<Choice | undefined>(() =>
    this.term() === 'all' ? 'all' : Number(this.term()) || undefined,
  );
  private readonly loadedStats = loader(
    () => `${this.student().id}:${this.asked() ?? ''}`,
    () => this.statsApi.studentStats(this.student().id, this.asked()),
    { keep: true },
  );
  protected readonly stats = computed(() => this.loadedStats.value() ?? null);
  protected readonly loading = this.loadedStats.loading;
  protected readonly failed = computed(
    () => this.loadedStats.failed() || this.loadedTerms.failed(),
  );
  protected readonly choice = computed<Choice | null>(() => {
    const st = this.stats();
    return this.asked() ?? (st && (st.term?.id ?? 'all'));
  });
  /** The terms, then "All terms". */
  protected readonly termOptions = computed<SelectOption<Choice>[]>(() => [
    ...optionsFrom(
      this.terms(),
      (t): Choice => t.id,
      (t) => t.name,
    ),
    { value: 'all', key: 'stats.allTerms' },
  ]);

  protected readonly latestFirst: StatsSort = { key: 'date', dir: 'desc' };

  protected readonly classColumns = computed(() => {
    const st = this.stats();
    this.language.current();
    return st ? this.statsDetail.studentClassColumns(st) : [];
  });
  protected readonly spotColumns = computed(() => {
    this.language.current();
    return this.statsDetail.studentSpotColumns();
  });
  protected readonly weekPoints = computed(() => {
    this.language.current();
    return this.statsService.weekPoints(this.stats());
  });
  protected readonly classKey = (c: StudentStats['classes'][number]) => c.class.id;
  protected readonly spotKey = (s: StudentStats['spots'][number]) => s.id;

  protected retry(): void {
    void this.loadedTerms.reload();
    void this.loadedStats.reload();
  }

  /** The address says which term to load. */
  protected pick(term: Choice | null): void {
    this.router.navigate([], { queryParams: { tab: 'stats', term }, replaceUrl: true });
  }

  protected pct(v: number | null): string {
    return this.statsService.pct(v);
  }

  exportClasses(st: StudentStats): void {
    this.statsExport.exportStudentClasses(st);
  }

  exportSpots(st: StudentStats): void {
    this.statsExport.exportStudentSpots(st);
  }
}
