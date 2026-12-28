import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { StatsApiService } from '../../../../core/stats-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { IncomeStats } from '../../../../core/school.model';
import { FORM } from '../../../../shared/form.imports';
import { loader } from '../../../../shared/loader.utils';
import { StatsTableComponent } from '../../../../shared/stats-table/stats-table.component';
import { StatsSort } from '../../../../shared/stats-table/stats-table.model';
import { BarChartComponent } from '../../../../shared/ui/bar-chart/bar-chart.component';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { TopStudentsComponent } from './top-students/top-students.component';
import { ClassIncome, DisciplineIncome, IncomeService, TermIncome } from './income.service';
import { optionsFrom } from '../../../../shared/forms/select/select.utils';

/**
 * Statistics > Income: what the school can expect in a year from its prices
 * and enrolments, month by month, per term and per class. In terms to come,
 * what is confirmed (who is enrolled) and what is only expected (who has not
 * renewed yet, hatched in the chart) are always apart. The app takes no
 * payments: these are the amounts students should pay, for planning. The year
 * is kept in ?year=. At the end, the students who bring in the most.
 */
@Component({
  selector: 'app-income-stats',
  imports: [UI, FORM, RouterLink, BarChartComponent, StatsTableComponent, TopStudentsComponent],
  templateUrl: './income-stats.component.html',
  styleUrl: './income-stats.component.scss',
})
export class IncomeStatsComponent {
  protected readonly countKey = countKey;
  private readonly api = inject(StatsApiService);
  private readonly router = inject(Router);
  private readonly income = inject(IncomeService);
  protected readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;

  /** From the address (?year=); this year when empty. */
  readonly year = input<string>();
  /** The term whose top students are listed (?top=); the whole year when empty. */
  readonly top = input<string>();
  protected readonly loaded = loader(
    () => Number(this.year()) || undefined,
    (year) => this.api.income(year),
    { keep: true },
  );
  protected readonly stats = computed(() => this.loaded.value() ?? null);

  protected readonly thisMonth = computed(() => this.today().slice(0, 7));
  protected readonly currency = computed(() => this.stats()?.currency ?? 'EUR');
  protected readonly totals = computed(() => {
    const st = this.stats();
    return st ? this.income.totals(st) : null;
  });
  /** This month's figures, when the year shown is this year. */
  protected readonly month = computed(
    () => this.stats()?.months.find((m) => m.month === this.thisMonth()) ?? null,
  );
  protected readonly points = computed(() => {
    this.language.current();
    const st = this.stats();
    return st ? this.income.points(st, this.thisMonth()) : [];
  });
  protected readonly series = computed(() => {
    const st = this.stats();
    return st ? this.income.series(st) : [];
  });
  /** Disciplines that bring anything in this year. */
  protected readonly disciplines = computed(
    () => this.stats()?.disciplines.filter((d) => d.enrolled + d.projected > 0) ?? [],
  );
  protected readonly disciplineColumns = computed(() =>
    this.income.disciplineColumns(this.currency(), this.projected()),
  );
  /** Whether any income is only expected, for its own columns and lines. */
  protected readonly projected = computed(() => (this.stats()?.totals.projected ?? 0) > 0);
  protected readonly unpriced = computed(() => this.stats()?.terms.filter((t) => t.unpriced) ?? []);
  /** The terms with visitors nobody has set a price for. */
  protected readonly unpricedVisitors = computed(
    () => this.stats()?.terms.filter((t) => t.visitors?.unpriced) ?? [],
  );
  /** The terms to come with students who have not renewed yet, by name. */
  protected readonly toRenew = computed(() =>
    (this.stats()?.terms ?? [])
      .filter((t) => t.to_renew)
      .map((t) => t.term.name)
      .join(', '),
  );

  protected readonly termColumns = computed(() => {
    this.language.current();
    return this.income.termColumns(this.currency(), this.projected());
  });
  protected readonly classColumns = computed(() => {
    this.language.current();
    return this.income.classColumns(this.currency(), this.projected());
  });
  protected readonly mostFirst: StatsSort = { key: 'total', dir: 'desc' };
  protected readonly yearOptions = computed(() =>
    optionsFrom(
      this.stats()?.years ?? [],
      (y) => y,
      (y) => String(y),
    ),
  );
  protected readonly termKey = (t: TermIncome) => t.term.id;
  protected readonly classKey = (c: ClassIncome) => c.class.id;
  protected readonly disciplineKey = (d: DisciplineIncome) => d.id;
  protected readonly format = (v: number, compact?: boolean) =>
    this.income.money(v, this.currency(), compact);

  protected pick(year: number | null): void {
    this.router.navigate([], {
      queryParams: { year, top: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected exportYear(st: IncomeStats): void {
    this.income.export(st);
  }
}
