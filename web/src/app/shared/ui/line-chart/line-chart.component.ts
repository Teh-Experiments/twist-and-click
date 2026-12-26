import {
  Component,
  DestroyRef,
  output,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

export interface LinePoint {
  /** Short x-axis label, e.g. "4 Jan". */
  label: string;
  /** Between 0 and 1, or null when there is nothing to show for that x. */
  value: number | null;
  /** Shown under the value in the tooltip and the table, e.g. "5 classes · 3 absences". */
  detail?: string;
  /** Picked out with a line and a ring, such as the date being looked at. */
  marked?: boolean;
  /** A count drawn as a bar along the bottom, on its own scale, such as open spots taken. */
  bar?: number | null;
  /** What the point stands for, handed back when it is clicked, such as a class date's id. */
  id?: number;
}

const PAD = { top: 12, right: 12, bottom: 28, left: 44 };
const TICKS = [0, 0.25, 0.5, 0.75, 1];

/**
 * With bars, they get their own strip under the line plot (height in px,
 * plus the gap above it), so a count is never read against the % axis.
 */
const STRIP = 56;
const STRIP_GAP = 18;
/** Room above the tallest bar for its number. */
const BAR_LABEL = 14;

/**
 * One series as a line over a 0–100 % scale, sized to its container, with an
 * optional count per point drawn as bars in their own strip under the line,
 * on their own scale and each with its number (shown with a legend once any
 * bar is above zero). Hovering snaps a crosshair to the nearest point
 * and shows its value; the same figures are in a table for screen readers, so
 * the tooltip never gates them. With `selectable`, clicking a point emits it.
 */
@Component({
  selector: 'app-line-chart',
  host: { class: 'block' },
  templateUrl: './line-chart.component.html',
  styleUrl: './line-chart.component.scss',
})
export class LineChartComponent {
  readonly points = input.required<LinePoint[]>();
  readonly caption = input('');
  readonly locale = input('en');
  /** In px, of the line plot; the bar strip adds to it. The width follows the container. */
  readonly height = input(200);
  /** Legend names for the line and the bars. */
  readonly lineLabel = input('');
  readonly barLabel = input('');
  /** Clicking a point (anywhere in its column) emits it through `pick`. */
  readonly selectable = input(false);
  readonly pick = output<LinePoint>();

  protected readonly pad = PAD;
  protected readonly ticks = TICKS;
  protected readonly Math = Math;

  private readonly destroy = inject(DestroyRef);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  protected readonly width = signal(600);
  protected readonly active = signal<(LinePoint & { x: number; y: number; index: number }) | null>(
    null,
  );

  private readonly plotWidth = computed(() => Math.max(60, this.width() - PAD.left - PAD.right));
  protected readonly step = computed(() =>
    this.points().length > 1 ? this.plotWidth() / (this.points().length - 1) : this.plotWidth(),
  );

  protected readonly placed = computed(() => {
    const pts = this.points();
    // Keep x labels about 64 px apart.
    const every = Math.max(1, Math.ceil(64 / this.step()));
    return pts.map((p, index) => ({
      ...p,
      index,
      x: pts.length > 1 ? PAD.left + index * this.step() : PAD.left + this.plotWidth() / 2,
      y: this.y(p.value ?? 0),
      showLabel: p.marked || index % every === 0,
    }));
  });

  /** Bars only show when at least one is above zero. */
  protected readonly hasBars = computed(() => this.points().some((p) => (p.bar ?? 0) > 0));
  private readonly barMax = computed(() => Math.max(1, ...this.points().map((p) => p.bar ?? 0)));
  protected readonly barWidth = computed(() => Math.max(4, Math.min(18, this.step() * 0.45)));

  /** The whole drawing's height: the line plot, then the bar strip when there are bars. */
  protected readonly svgHeight = computed(
    () => this.height() + (this.hasBars() ? STRIP + STRIP_GAP : 0),
  );
  /** Where the line plot ends (its 0 %). */
  protected readonly lineBottom = computed(() => this.height() - PAD.bottom);
  /** The bar strip's baseline, just above the x labels. */
  protected readonly stripBottom = computed(() => this.svgHeight() - PAD.bottom);

  /** The bars' top edge and height in px, in their own strip. */
  protected bar(p: LinePoint): { y: number; h: number } {
    const base = this.stripBottom();
    const h = ((p.bar ?? 0) / this.barMax()) * (STRIP - BAR_LABEL);
    return { y: base - h, h };
  }

  protected choose(p: LinePoint): void {
    if (this.selectable() && !p.marked) {
      this.pick.emit(p);
    }
  }

  /** Breaks the line where a value is missing. */
  protected readonly path = computed(() => {
    let d = '';
    let pen = false;
    for (const p of this.placed()) {
      if (p.value === null) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      pen = true;
    }
    return d;
  });

  constructor() {
    afterNextRender(() => {
      const el = this.box().nativeElement;
      const observer = new ResizeObserver(() => this.width.set(el.clientWidth || 600));
      observer.observe(el);
      this.destroy.onDestroy(() => observer.disconnect());
    });
  }

  protected y(v: number): number {
    return PAD.top + (1 - Math.max(0, Math.min(1, v))) * (this.lineBottom() - PAD.top);
  }

  protected clampX(x: number): number {
    return Math.min(Math.max(x, 60), this.width() - 60);
  }

  protected percent(v: number): string {
    return new Intl.NumberFormat(this.locale(), {
      style: 'percent',
      maximumFractionDigits: 0,
    }).format(v);
  }
}
