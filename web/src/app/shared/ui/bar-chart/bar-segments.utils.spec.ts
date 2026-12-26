import { countSegments, seriesColour, stackSegments } from './bar-segments.utils';

describe('seriesColour', () => {
  it('cycles through eight colours, with the primary one for no series', () => {
    expect(seriesColour(-1)).toBe('series-primary');
    expect(seriesColour(0)).toBe('series-0');
    expect(seriesColour(9)).toBe('series-1');
  });
});

describe('stackSegments', () => {
  const scale = (v: number) => v * 10;

  it('stacks the solid part, then the hatched one, with a gap from the upper piece', () => {
    const pieces = stackSegments({ label: 'Jan', value: 5, extra: 2 }, [], 100, scale);
    expect(pieces).toEqual([
      {
        key: 'all-v',
        colour: 'series-primary',
        value: 5,
        hatched: false,
        top: 50,
        height: 50,
        last: false,
      },
      {
        key: 'all-x',
        colour: 'series-primary',
        value: 2,
        hatched: true,
        top: 30,
        height: 18,
        last: true,
      },
    ]);
  });

  it('puts every solid part of the series below every hatched part, and skips empty ones', () => {
    const point = {
      label: 'Feb',
      value: 4,
      extra: 1,
      parts: [
        { key: 1, value: 3, extra: 1 },
        { key: 2, value: 1 },
      ],
    };
    const series = [
      { key: 1, label: 'Swing' },
      { key: 2, label: 'Tango' },
      { key: 3, label: 'Salsa' },
    ];
    const pieces = stackSegments(point, series, 100, scale);
    expect(pieces.map((p) => [p.key, p.colour, p.hatched])).toEqual([
      ['1-v', 'series-0', false],
      ['2-v', 'series-1', false],
      ['1-x', 'series-0', true],
    ]);
    expect(pieces.at(-1)!.last).toBe(true);
  });

  it('keeps a tiny piece without a gap', () => {
    const [, tiny] = stackSegments({ label: 'Mar', value: 5, extra: 0.1 }, [], 100, scale);
    expect(tiny.height).toBe(1);
  });
});

describe('countSegments', () => {
  it('draws one line, and a dashed one above it only where more are expected', () => {
    const points = [
      { x: 0, count: 5 },
      { x: 10, count: 6 },
      { x: 20, count: 2, countExtra: 3 },
      { x: 30 },
    ];
    expect(countSegments(points, (v) => v * 10)).toEqual([
      { key: '0', d: 'M0,50L10,60', dashed: false },
      { key: '1', d: 'M10,60L20,20', dashed: false },
      { key: '1-x', d: 'M10,60L20,50', dashed: true },
      { key: '2', d: 'M20,20L30,0', dashed: false },
      { key: '2-x', d: 'M20,50L30,0', dashed: true },
    ]);
  });
});
