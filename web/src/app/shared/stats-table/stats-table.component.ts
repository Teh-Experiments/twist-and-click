import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../core/language.service';
import { UI } from '../ui.imports';
import { MeterComponent } from '../ui/meter/meter.component';
import { RankedRow, StatsAction, StatsColumn, StatsSort } from './stats-table.model';
import {
  ACTION_WIDTH,
  NAME_MIN_WIDTH,
  RANK_WIDTH,
  columnWidth,
  firstDirection,
  isText,
  rankRows,
} from './stats-table.utils';

/**
 * The one table every statistics list uses: a heading with its CSV button,
 * then the ranking number, the name, the counts and the attendance, always
 * in that order and at fixed widths. Every name can be a link, a click on a
 * heading sorts by it, long lists show the first rows with "Show all", and
 * below 768 px each row becomes the name with its main figure and the other
 * figures on a second line.
 */
@Component({
  selector: 'app-stats-table',
  imports: [UI, RouterLink, NgTemplateOutlet, MeterComponent],
  templateUrl: './stats-table.component.html',
  styleUrl: './stats-table.component.scss',
})
export class StatsTableComponent<T> {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  /** Translation key of the heading. */
  readonly heading = input.required<string>();
  /** Translation key of the line under the heading. */
  readonly help = input<string>();
  /** Translation key of a note under the table. */
  readonly footnote = input<string>();
  /** Translation key shown when there are no rows. */
  readonly empty = input<string>('stats.none');
  readonly columns = input.required<StatsColumn<T>[]>();
  readonly rows = input.required<T[]>();
  readonly rowKey = input.required<(row: T) => string | number>();
  /** Shows the ranking number. */
  readonly ranked = input(false);
  /** The starting order; null keeps the rows as given. */
  readonly sort = input<StatsSort | null>(null);
  /** Shows this many rows until "Show all". */
  readonly limit = input<number | null>(null);
  /** Shows the CSV button. */
  readonly csv = input(true);
  /** A button at the end of every row; it answers in `act`. */
  readonly action = input<StatsAction<T> | null>(null);
  readonly act = output<T>();
  readonly testId = input<string>();
  /** The CSV button was pressed. */
  readonly download = output<void>();

  protected readonly current = linkedSignal(() => this.sort());
  protected readonly expanded = signal(false);

  private readonly ordered = computed<RankedRow<T>[]>(() =>
    rankRows(this.rows(), this.columns(), this.current(), this.ranked()),
  );

  protected readonly shown = computed(() => {
    const limit = this.limit();
    const all = this.ordered();
    return limit && !this.expanded() ? all.slice(0, limit) : all;
  });

  protected readonly hasMore = computed(() => {
    const limit = this.limit();
    return limit !== null && this.rows().length > limit;
  });

  protected readonly nameColumn = computed(() => this.columns().find((c) => c.type === 'name'));
  protected readonly figures = computed(() => this.columns().filter((c) => c.type !== 'name'));

  /** The figure beside the name on phones. */
  protected readonly mainColumn = computed(() => {
    const figures = this.figures();
    return (
      figures.find((c) => c.main) ??
      figures.find((c) => c.type === 'percent') ??
      figures.find((c) => c.type === 'count' || c.type === 'wide')
    );
  });
  protected readonly otherColumns = computed(() =>
    this.figures().filter((c) => c !== this.mainColumn()),
  );

  /** Below this width the table scrolls sideways instead of squeezing the name. */
  protected readonly minWidth = computed(
    () =>
      (this.ranked() ? RANK_WIDTH : 0) +
      (this.action() ? ACTION_WIDTH : 0) +
      NAME_MIN_WIDTH +
      this.figures().reduce((sum, c) => sum + this.headed(c), 0),
  );

  protected readonly rankWidth = RANK_WIDTH;
  protected readonly actionWidth = ACTION_WIDTH;
  protected readonly isText = (c: StatsColumn<T>) => isText(c.type);

  protected width(c: StatsColumn<T>): number | null {
    return c.type === 'name' ? null : this.headed(c);
  }

  private headed(c: StatsColumn<T>): number {
    // Read, so that the widths follow a change of language.
    this.language.current();
    return columnWidth(c.type, this.translate.instant(c.label), {
      sortable: c.sortable,
      amounts: c.type === 'money' ? this.rows().map((row) => this.show(c, row)) : [],
    });
  }

  protected sortBy(c: StatsColumn<T>): void {
    if (c.sortable === false) return;
    const now = this.current();
    this.current.set({
      key: c.key,
      dir: now?.key === c.key ? (now.dir === 'asc' ? 'desc' : 'asc') : firstDirection(c.type),
    });
  }

  protected ariaSort(c: StatsColumn<T>): string | null {
    const now = this.current();
    if (c.sortable === false) return null;
    if (now?.key !== c.key) return 'none';
    return now.dir === 'asc' ? 'ascending' : 'descending';
  }

  protected sortIcon(c: StatsColumn<T>): string {
    const now = this.current();
    if (now?.key !== c.key) return 'iconoirDataTransferBoth';
    return now.dir === 'asc' ? 'iconoirArrowUp' : 'iconoirArrowDown';
  }

  /** The value as text: a percentage, a number, or "—" when empty. */
  protected show(c: StatsColumn<T>, row: T): string {
    if (c.text) return c.text(row);
    const v = c.value(row);
    if (v === null) return '—';
    if (c.type === 'percent' && typeof v === 'number') {
      return new Intl.NumberFormat(this.language.current(), {
        style: 'percent',
        maximumFractionDigits: 0,
      }).format(v);
    }
    return String(v);
  }

  /** For the attendance bar. */
  protected percent(c: StatsColumn<T>, row: T): number | null {
    const v = c.value(row);
    return typeof v === 'number' ? v : null;
  }

  protected toggle(): void {
    this.expanded.update((v) => !v);
  }
}
