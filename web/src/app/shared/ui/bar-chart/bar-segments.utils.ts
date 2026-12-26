import { BarPoint, BarSeries } from './bar-chart.component';

/** One piece of a stacked column: its series colour, and whether it is hatched. */
export interface BarSegment {
  key: string;
  /** CSS class with the colour: series-0 … series-7, or series-primary. */
  colour: string;
  hatched: boolean;
  /** Its value, the top of the piece drawn and its height, in px. */
  value: number;
  top: number;
  height: number;
  /** The topmost piece gets the rounded corners. */
  last: boolean;
}

/** The colour class of the series at this place in the list. */
export function seriesColour(index: number): string {
  return index < 0 ? 'series-primary' : `series-${index % 8}`;
}

/**
 * A column's pieces from the baseline up: the solid parts of each series, in
 * the series' order, then their hatched parts, so everything projected sits
 * on top of what is enrolled. Without series, one solid and one hatched part.
 * A 2 px gap separates touching pieces; it comes out of the upper piece, so
 * the column's top still reads true.
 */
export function stackSegments(
  point: BarPoint,
  series: BarSeries[],
  bottom: number,
  scale: (v: number) => number,
): BarSegment[] {
  const parts = series.length
    ? series.map((s, i) => {
        const part = point.parts?.find((p) => p.key === s.key);
        return {
          key: String(s.key),
          colour: seriesColour(i),
          value: part?.value ?? 0,
          extra: part?.extra ?? 0,
        };
      })
    : [{ key: 'all', colour: seriesColour(-1), value: point.value, extra: point.extra ?? 0 }];
  const pieces = [
    ...parts.map((p) => ({ key: `${p.key}-v`, colour: p.colour, value: p.value, hatched: false })),
    ...parts.map((p) => ({ key: `${p.key}-x`, colour: p.colour, value: p.extra, hatched: true })),
  ].filter((p) => p.value > 0);

  let base = bottom;
  return pieces.map((p, i) => {
    const h = scale(p.value);
    const top = base - h;
    const gap = i > 0 && h > 2 ? 2 : 0;
    base = top;
    return { ...p, top, height: Math.max(0, h - gap), last: i === pieces.length - 1 };
  });
}

/**
 * The line of the counts, month to month, and a dashed one for them with
 * those only expected: only where there are any, so it starts and ends on
 * the solid line.
 */
export function countSegments(
  points: { x: number; count?: number; countExtra?: number }[],
  y: (v: number) => number,
): { key: string; d: string; dashed: boolean }[] {
  const line = (of: (p: (typeof points)[number]) => number, i: number) =>
    `M${points[i]!.x},${y(of(points[i]!))}L${points[i + 1]!.x},${y(of(points[i + 1]!))}`;
  return points.slice(1).flatMap((p, i) => {
    const solid = { key: `${i}`, d: line((q) => q.count ?? 0, i), dashed: false };
    if (!p.countExtra && !points[i]!.countExtra) return [solid];
    const all = line((q) => (q.count ?? 0) + (q.countExtra ?? 0), i);
    return [solid, { key: `${i}-x`, d: all, dashed: true }];
  });
}
