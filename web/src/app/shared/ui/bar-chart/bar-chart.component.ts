import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { moneyTicks } from '../../money.utils';
import { countSegments, seriesColour, stackSegments } from './bar-segments.utils';

/**
 * One stacked series, such as a dance discipline. Its colour follows its place
 * in the list, unless it brings its own (a colour a school chose).
 */
export interface BarSeries {
  key: number;
  label: string;
  /** A CSS colour used instead of the palette's. */
  colour?: string | null;
}

export interface BarPoint {
  /** Short x-axis label, e.g. "Jan". */
  label: string;
  /** The solid part of the bar, such as income from enrolments. */
  value: number;
  /** A hatched part stacked on top, such as projected income. */
  extra?: number;
  /** With series: each one's solid and hatched part (adding up to value and extra). */
  parts?: { key: number; value: number; extra?: number }[];
  /** The heading of the tooltip and table row, e.g. "January 2027". */
  title?: string;
  /** Shown under the figures, e.g. "32 students". */
  detail?: string;
  /** Picked out with a darker label, such as this month. */
  marked?: boolean;
  /** A count drawn as a line above the columns, such as the students. */
  count?: number;
  /** More of them only expected, such as students who have not renewed yet: a dashed line above. */
  countExtra?: number;
}

const PAD = { top: 12, right: 8, bottom: 28, left: 64 };
/** The count's own band above the columns: its height and the space under it. */
const LINE = { height: 64, gap: 36 };
/** The columns' height in px. The width follows the container. */
const HEIGHT = 220;
/** The tooltip's width, in px (w-52). */
const TIP_WIDTH = 208;

/**
 * Amounts as columns, sized to their container, on one axis from zero. Each
 * column can stack a hatched part (such as a projection) on its solid part,
 * with a 2 px gap between them. With `series`, each column is split into
 * them (such as dance disciplines), one colour each, hatched parts on top. With a `countLabel`, the points' counts
 * (such as students) are a line in a band of their own above the columns,
 * on its own axis and lined up with them month by month, never sharing the
 * columns' scale; with those only expected on top, dashed. Hovering a column shows its
 * figures; the same figures are in a table for screen readers. `format`
 * writes amounts (such as money) for the axis, tooltip and table.
 */
@Component({
  selector: 'app-bar-chart',
  host: { class: 'block' },
  templateUrl: './bar-chart.component.html',
  styleUrl: './bar-chart.component.scss',
})
export class BarChartComponent {
  readonly points = input.required<BarPoint[]>();
  readonly caption = input('');
  /** Legend names for the solid and the hatched parts. */
  readonly valueLabel = input('');
  readonly extraLabel = input('');
  readonly format = input<(v: number, compact?: boolean) => string>((v) => String(v));
  /** The name of both parts together, in the tooltip and the table. */
  readonly totalLabel = input('');
  /** Legend name of the counts' line; without it, no line. */
  readonly countLabel = input('');
  /** And of the dashed one, with those only expected. */
  readonly countExtraLabel = input('');
  /** Stacks each column by these, in this order; empty: one colour (the accent). */
  readonly series = input<BarSeries[]>([]);

  protected readonly pad = PAD;
  protected readonly Math = Math;
  /** Unique per chart, for the hatch pattern's id. */
  protected readonly patternId = `bar-hatch-${nextId++}`;

  private readonly destroy = inject(DestroyRef);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  protected readonly width = signal(600);
  protected readonly active = signal<number | null>(null);

  protected readonly hasCount = computed(
    () => !!this.countLabel() && this.points().some((p) => p.count !== undefined),
  );
  /** Where the columns' band starts: under the counts' band, if any. */
  protected readonly offset = computed(() => (this.hasCount() ? LINE.height + LINE.gap : 0));
  protected readonly total = computed(() => HEIGHT + this.offset());
  /** 0, a middle step and the top: the band is short, so three lines at most. */
  protected readonly countTicks = computed(() => {
    const max = Math.max(1, ...this.points().map((p) => (p.count ?? 0) + (p.countExtra ?? 0)));
    const power = 10 ** Math.floor(Math.log10(max / 2));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= max / 2)!;
    return [0, step, step * 2].map((t) => Math.round(t * 100) / 100);
  });
  /** The series with any amount, each with its colour, for the legend. */
  protected readonly legend = computed(() =>
    this.series()
      .map((s, i) => ({ ...s, colour: seriesColour(i) }))
      .filter((s) =>
        this.points().some((p) =>
          p.parts?.some((x) => x.key === s.key && x.value + (x.extra ?? 0) > 0),
        ),
      ),
  );
  /** Colour classes whose series bring their own colour, with that colour (set as --series). */
  private readonly ownColours = computed(
    () =>
      new Map(
        this.series()
          .map((s, i) => [seriesColour(i), s.colour] as const)
          .filter((e): e is readonly [string, string] => !!e[1]),
      ),
  );
  /** The colour to set on an element of this colour class, when its series brings one. */
  protected own(colourClass: string): string | null {
    return this.ownColours().get(colourClass) ?? null;
  }
  /** The colours that have a hatched piece somewhere, for their patterns. */
  protected readonly hatchColours = computed(() => [
    ...new Set(
      this.placed().flatMap((p) => p.segments.filter((s) => s.hatched).map((s) => s.colour)),
    ),
  ]);
  protected readonly hasExtra = computed(() => this.points().some((p) => (p.extra ?? 0) > 0));
  protected readonly hasCountExtra = computed(() => this.points().some((p) => !!p.countExtra));
  protected readonly ticks = computed(() =>
    moneyTicks(Math.max(0, ...this.points().map((p) => p.value + (p.extra ?? 0)))),
  );
  private readonly top = computed(() => this.ticks()[this.ticks().length - 1] || 1);
  private readonly plotWidth = computed(() => Math.max(60, this.width() - PAD.left - PAD.right));
  protected readonly step = computed(() => this.plotWidth() / Math.max(1, this.points().length));
  protected readonly barWidth = computed(() => Math.max(6, Math.min(24, this.step() * 0.6)));
  protected readonly bottom = computed(() => this.total() - PAD.bottom);

  /** Each column's place: its centre, its top and its stacked pieces. */
  protected readonly placed = computed(() => {
    // Keep x labels about 36 px apart (a phone shows every other month).
    const every = Math.max(1, Math.ceil(36 / this.step()));
    return this.points().map((p, index) => ({
      ...p,
      index,
      x: PAD.left + (index + 0.5) * this.step(),
      topY: this.y(p.value + (p.extra ?? 0)),
      segments: stackSegments(p, this.series(), this.bottom(), (v) => this.scale(v)),
      showLabel: p.marked || index % every === 0,
    }));
  });

  /** A series' amount in a column, for the tooltip and the table. */
  protected partOf(p: BarPoint, key: number): number {
    const part = p.parts?.find((x) => x.key === key);
    return (part?.value ?? 0) + (part?.extra ?? 0);
  }

  constructor() {
    afterNextRender(() => {
      const el = this.box().nativeElement;
      const observer = new ResizeObserver(() => this.width.set(el.clientWidth || 600));
      observer.observe(el);
      this.destroy.onDestroy(() => observer.disconnect());
    });
  }

  /** The counts' line and, where more are expected, the dashed one above it. */
  protected readonly countLines = computed(() =>
    countSegments(this.placed(), (v) => this.countY(v)),
  );

  protected countY(v: number): number {
    const top = this.countTicks()[this.countTicks().length - 1] || 1;
    return PAD.top + LINE.height - (Math.max(0, v) / top) * LINE.height;
  }

  /** A column from its top, with 4 px rounded top corners when it ends the bar. */
  protected column(x: number, top: number, h: number, round: boolean): string {
    const w = this.barWidth() / 2;
    const r = round ? Math.min(4, h, w) : 0;
    const bottom = top + h;
    return (
      `M${x - w},${bottom}V${top + r}` +
      (r ? `Q${x - w},${top} ${x - w + r},${top}` : '') +
      `H${x + w - r}` +
      (r ? `Q${x + w},${top} ${x + w},${top + r}` : '') +
      `V${bottom}Z`
    );
  }

  protected y(v: number): number {
    return this.bottom() - this.scale(v);
  }

  private scale(v: number): number {
    return (Math.max(0, v) / this.top()) * (this.bottom() - this.offset() - PAD.top);
  }

  /** The tooltip beside the column (left of it in the right half), kept inside the chart. */
  protected tipLeft(x: number): number {
    const gap = this.barWidth() / 2 + 8;
    const left = x > this.width() / 2 ? x - gap - TIP_WIDTH : x + gap;
    return Math.min(Math.max(0, left), Math.max(0, this.width() - TIP_WIDTH));
  }
}

let nextId = 0;
