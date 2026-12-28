import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { IncomeFigures, IncomeStats } from '../../../../core/school.model';
import { downloadCsv, toCsv } from '../../../../shared/csv.utils';
import { formatDate } from '../../../../shared/dates.utils';
import { countKey } from '../../../../shared/labels.utils';
import { formatMoney, priceOptions } from '../../../../shared/money.utils';
import { StatsColumn } from '../../../../shared/stats-table/stats-table.model';
import { BarPoint, BarSeries } from '../../../../shared/ui/bar-chart/bar-chart.component';
import { classLink, StatsService } from '../stats.service';

export type ClassIncome = IncomeStats['classes'][number];
export type TermIncome = IncomeStats['terms'][number];
export type DisciplineIncome = IncomeStats['disciplines'][number];

/** The chart has eight colours: past them, the rest share one as "other". */
const MAX_SERIES = 8;
const OTHER = -1;

/** Statistics > Income: its figures, chart points, tables and downloads. */
@Injectable({ providedIn: 'root' })
export class IncomeService {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly stats = inject(StatsService);

  money(amount: number, currency: string, compact = false): string {
    return formatMoney(amount, currency, this.language.current(), { compact });
  }

  /** The year's figures, with the average of the months that bring money in. */
  totals(st: IncomeStats): { enrolled: number; projected: number; all: number; perMonth: number } {
    const { enrolled, projected } = st.totals;
    const paying = st.months.filter((m) => m.enrolled + m.projected > 0).length;
    const all = round(enrolled + projected);
    return { enrolled, projected, all, perMonth: paying ? round(all / paying) : 0 };
  }

  /**
   * The disciplines the bars are split by, in a fixed order (by id), so each
   * keeps its colour from year to year; past eight, the rest are "other". A
   * colour the school chose for a discipline replaces the chart's own.
   */
  series(st: IncomeStats): BarSeries[] {
    const all = st.disciplines.map((d) => ({ key: d.id, label: d.name, colour: d.colour }));
    return all.length <= MAX_SERIES
      ? all
      : [
          ...all.slice(0, MAX_SERIES - 1),
          { key: OTHER, label: this.translate.instant('income.otherDisciplines') },
        ];
  }

  /** The months as columns, this month picked out. */
  points(st: IncomeStats, thisMonth: string): BarPoint[] {
    const lang = this.language.current();
    const shown = new Set(this.series(st).map((s) => s.key));
    return st.months.map((m) => ({
      label: formatDate(`${m.month}-01`, lang, { month: 'short' }).replace('.', ''),
      title: formatDate(`${m.month}-01`, lang, { month: 'long', year: 'numeric' }),
      value: m.enrolled,
      extra: m.projected,
      parts: foldParts(m.disciplines, shown),
      marked: m.month === thisMonth,
      // The students enrolled as a line above the bars, and dashed with those who have not renewed yet.
      count: m.confirmed,
      countExtra: m.students - m.confirmed,
    }));
  }

  /** `projected`: whether any income is only expected; without any its column is left out. */
  termColumns(currency: string, projected: boolean): StatsColumn<TermIncome>[] {
    return [
      {
        key: 'term',
        label: 'stats.term',
        type: 'name',
        value: (t) => t.term.name,
        // Who has not renewed yet, and who pays which way when there is more than one.
        detail: (t) =>
          [
            t.to_renew
              ? this.translate.instant(countKey('income.toRenew', t.to_renew), { n: t.to_renew })
              : '',
            t.plans.length > 1
              ? t.plans
                  .map((p) =>
                    this.translate.instant('income.plans.' + p.price_unit, { n: p.students }),
                  )
                  .join(' · ')
              : '',
            (t.bundles ?? [])
              .map((b) =>
                this.translate.instant('income.bundleStudents', { name: b.name, n: b.students }),
              )
              .join(' · '),
            t.couples
              ? this.translate.instant(countKey('income.couples', t.couples), { n: t.couples })
              : '',
            t.visitors?.count
              ? `${this.visitors(t.visitors.count)} (${this.money(t.visitors.income, currency)})`
              : '',
          ]
            .filter(Boolean)
            .join(' · ') || null,
        note: (t) =>
          t.unpriced
            ? { key: 'income.unpricedNote', params: { n: t.unpriced }, tone: 'warning' }
            : null,
        sortable: false,
      },
      {
        key: 'price',
        label: 'income.termPrice',
        type: 'wide',
        value: (t) => priceOptions(t.term)[0]?.price ?? null,
        text: (t) =>
          priceOptions(t.term)
            .map((o) =>
              this.translate.instant('setup.term.per.' + o.price_unit, {
                price: this.money(o.price, currency),
              }),
            )
            .join(' · ') || '—',
        sortable: false,
      },
      {
        key: 'students',
        // Those yet to renew are not in it: they are under the name.
        label: projected ? 'income.studentsConfirmed' : 'income.students',
        type: 'count',
        value: (t) => t.students,
        sortable: false,
      },
      {
        key: 'enrolments',
        label: 'income.enrolments',
        type: 'count',
        value: (t) => t.enrolments,
        sortable: false,
      },
      ...this.moneyColumns<TermIncome>(currency, false, projected),
    ];
  }

  disciplineColumns(currency: string, projected: boolean): StatsColumn<DisciplineIncome>[] {
    return [
      { key: 'discipline', label: 'income.discipline', type: 'name', value: (d) => d.name },
      { key: 'students', label: 'income.students', type: 'count', value: (d) => d.students },
      ...this.moneyColumns<DisciplineIncome>(currency, true, projected),
    ];
  }

  classColumns(currency: string, projected: boolean): StatsColumn<ClassIncome>[] {
    return [
      {
        key: 'class',
        label: 'stats.class',
        type: 'name',
        value: (c) => this.stats.classLabel(c.class),
        // They are not among its students.
        detail: (c) => (c.visitors ? this.visitors(c.visitors) : null),
        link: (c) => classLink(c.class.id),
      },
      { key: 'students', label: 'income.students', type: 'count', value: (c) => c.students },
      ...this.moneyColumns<ClassIncome>(currency, true, projected),
    ];
  }

  private visitors(n: number): string {
    return this.translate.instant(countKey('visitors.short', n), { n });
  }

  /** Confirmed, not confirmed yet, and both together (the main figure). */
  moneyColumns<T extends Omit<IncomeFigures, 'students'>>(
    currency: string,
    sortable: boolean,
    projected: boolean,
  ): StatsColumn<T>[] {
    const col = (
      key: string,
      label: string,
      value: (r: T) => number,
      main = false,
    ): StatsColumn<T> => ({
      key,
      label,
      type: 'money',
      value,
      text: (r) => this.money(value(r), currency),
      main,
      sortable,
    });
    return projected
      ? [
          col('enrolled', 'income.enrolled', (r) => r.enrolled),
          col('projected', 'income.projected', (r) => r.projected),
          col('total', 'income.total', (r) => round(r.enrolled + r.projected), true),
        ]
      : [col('total', 'income.total', (r) => r.enrolled, true)];
  }

  /** The year month by month, then each class, as one spreadsheet. */
  export(st: IncomeStats): void {
    const t = (k: string) => this.translate.instant(k);
    const students = [t('income.studentsConfirmed'), t('income.studentsExpected')];
    const head = [t('income.enrolled'), t('income.projected'), t('income.total')];
    const lang = this.language.current();
    const rows: (string | number | null)[][] = [
      [t('income.month'), ...students, ...head, t('income.currency')],
      ...st.months.map((m) => [
        formatDate(`${m.month}-01`, lang, { month: 'long', year: 'numeric' }),
        m.confirmed,
        m.students,
        m.enrolled,
        m.projected,
        round(m.enrolled + m.projected),
        st.currency,
      ]),
      [],
      [t('stats.class'), t('income.students'), ...head, t('income.currency')],
      ...st.classes.map((c) => [
        this.stats.classLabel(c.class),
        c.students,
        c.enrolled,
        c.projected,
        round(c.enrolled + c.projected),
        st.currency,
      ]),
    ];
    downloadCsv(`income-${st.year}.csv`, toCsv(rows, lang));
  }
}

/** Disciplines past the chart's colours added up as one "other" part. */
function foldParts(
  parts: IncomeStats['months'][number]['disciplines'],
  shown: Set<number>,
): NonNullable<BarPoint['parts']> {
  const out = new Map<number, { key: number; value: number; extra: number }>();
  for (const p of parts) {
    const key = shown.has(p.id) ? p.id : OTHER;
    const part = out.get(key) ?? { key, value: 0, extra: 0 };
    part.value += p.enrolled;
    part.extra += p.projected;
    out.set(key, part);
  }
  return [...out.values()];
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}
