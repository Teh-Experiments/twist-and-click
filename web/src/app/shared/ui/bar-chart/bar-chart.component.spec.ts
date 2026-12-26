import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BarChartComponent, BarPoint } from './bar-chart.component';
import { textOf } from '../../../../testing/providers';

@Component({
  imports: [BarChartComponent],
  template: `<app-bar-chart
    [points]="points()"
    caption="Income"
    valueLabel="Enrolled"
    extraLabel="If they renew"
    [format]="format"
  />`,
})
class Host {
  points = signal<BarPoint[]>([
    { label: 'Jan', title: 'January', value: 300, detail: '10 students' },
    { label: 'Feb', value: 200, extra: 100, marked: true },
    { label: 'Mar', value: 0, extra: 400 },
    { label: 'Apr', value: 0 },
  ]);
  format = (v: number, compact?: boolean) => (compact ? `${v / 100}c` : `€${v}`);
}

@Component({
  imports: [BarChartComponent],
  template: `<app-bar-chart
    [points]="points"
    valueLabel="Confirmed"
    extraLabel="Not yet"
    totalLabel="Total"
    countLabel="Students"
    countExtraLabel="With the rest"
  />`,
})
class CountHost {
  points: BarPoint[] = [
    { label: 'Jan', value: 300, count: 8 },
    { label: 'Feb', value: 200, count: 10 },
    { label: 'Mar', value: 100, extra: 400, count: 3, countExtra: 9 },
  ];
}

@Component({
  imports: [BarChartComponent],
  template: `<app-bar-chart
    [points]="points"
    [series]="series"
    valueLabel="Enrolled"
    extraLabel="If they renew"
  />`,
})
class SeriesHost {
  series = [
    { key: 1, label: 'Lindy' },
    { key: 2, label: 'Balboa' },
    { key: 3, label: 'Shag' },
  ];
  points: BarPoint[] = [
    {
      label: 'Jan',
      value: 300,
      extra: 50,
      parts: [
        { key: 1, value: 200, extra: 50 },
        { key: 2, value: 100 },
      ],
    },
    { label: 'Feb', value: 0, extra: 100, parts: [{ key: 1, value: 0, extra: 100 }] },
  ];
}

@Component({
  imports: [BarChartComponent],
  template: `<app-bar-chart [points]="points" [series]="series" />`,
})
class OwnColourHost {
  series = [
    { key: 1, label: 'Lindy', colour: '#123456' },
    { key: 2, label: 'Balboa', colour: null },
  ];
  points: BarPoint[] = [
    {
      label: 'Jan',
      value: 300,
      extra: 50,
      parts: [
        { key: 1, value: 200, extra: 50 },
        { key: 2, value: 100 },
      ],
    },
  ];
}

describe('BarChartComponent', () => {
  let observed: (() => void) | undefined;
  const disconnect = vi.fn();

  beforeEach(() => {
    observed = undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          observed = cb;
        }
        observe() {}
        unobserve() {}
        disconnect = disconnect;
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  async function render() {
    TestBed.configureTestingModule({ imports: [Host] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('lists every amount in a table for screen readers', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('tbody tr')].map((r) => textOf(r as HTMLElement));
    expect(rows[0]).toContain('January');
    expect(rows[0]).toContain('Enrolled: €300');
    expect(rows[0]).toContain('If they renew: €0');
    expect(rows[0]).toContain('10 students');
    expect(rows[2]).toContain('If they renew: €400');
  });

  it('stacks the hatched part on the solid one, on round axis steps', async () => {
    const { el } = await render();
    const solid = el.querySelectorAll('path.s-fill.series-primary');
    const hatched = el.querySelectorAll('path[fill^="url(#bar-hatch-"]');
    expect(solid.length).toBe(2);
    expect(hatched.length).toBe(2);
    expect(textOf(el)).toContain('0c 2c 4c');
    expect(el.querySelector('[data-testid="extra-legend"]')).not.toBeNull();
    // The marked month's label is dark.
    expect(el.querySelector('text.font-semibold')!.textContent!.trim()).toBe('Feb');
  });

  it('shows a column’s figures under the pointer', async () => {
    const { el, fixture } = await render();
    const zones = el.querySelectorAll('rect[fill="transparent"]');
    zones[1].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    const tip = el.querySelector('[data-testid="bar-tooltip"]')!;
    expect(textOf(tip as HTMLElement)).toContain('Feb');
    expect(textOf(tip as HTMLElement)).toContain('If they renew: €100');
    zones[0].dispatchEvent(new Event('pointermove'));
    fixture.detectChanges();
    expect(textOf(el.querySelector('[data-testid="bar-tooltip"]') as HTMLElement)).toContain(
      '10 students',
    );
    el.querySelector('div.relative')!.dispatchEvent(new Event('pointerleave'));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="bar-tooltip"]')).toBeNull();
  });

  it('leaves the hatched legend out when nothing is projected', async () => {
    TestBed.configureTestingModule({ imports: [Host] });
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.points.set([{ label: 'Only', value: 0 }]);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="extra-legend"]')).toBeNull();
    expect(el.querySelectorAll('path').length).toBe(0);
  });

  it('draws the counts as a line in their own band above, with those only expected dashed', async () => {
    TestBed.configureTestingModule({ imports: [CountHost] });
    const fixture = TestBed.createComponent(CountHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(textOf(el.querySelector('[data-testid="count-legend"]') as HTMLElement)).toBe(
      'Students',
    );
    // Taller by the band; the columns keep their own axis.
    expect(el.querySelector('svg')!.getAttribute('height')).toBe(String(220 + 64 + 36));
    const segments = [...el.querySelectorAll('[data-testid="count-line"]')];
    // Jan to Feb, Feb to Mar (down to the 3 confirmed), and the dashed one up to all 12.
    expect(segments.map((s) => s.getAttribute('stroke-dasharray'))).toEqual([null, null, '5 4']);
    expect(textOf(el.querySelector('[data-testid="count-extra-legend"]') as HTMLElement)).toBe(
      'With the rest',
    );
    // Its own steps, three at most: 0 to 12 students, apart from the money ones.
    expect(textOf(el)).toContain('0 10 20');
    expect(el.querySelectorAll('circle.fill-card')).toHaveLength(1);
    const rows = [...el.querySelectorAll('tbody tr')].map((r) => textOf(r as HTMLElement));
    expect(rows[2]).toContain('Students: 3With the rest: 12');
    el.querySelectorAll('rect[fill="transparent"]')[2].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    expect(textOf(el.querySelector('[data-testid="bar-tooltip"]') as HTMLElement)).toContain(
      'Confirmed: 100Not yet: 400Total: 500Students: 3With the rest: 12',
    );
    el.querySelectorAll('rect[fill="transparent"]')[1].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    expect(textOf(el.querySelector('[data-testid="bar-tooltip"]') as HTMLElement)).toContain(
      'Students: 10',
    );
  });

  it('splits each column by series, one colour each, with the hatched parts on top', async () => {
    TestBed.configureTestingModule({ imports: [SeriesHost] });
    const fixture = TestBed.createComponent(SeriesHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    // Shag has nothing: no legend entry.
    expect(
      [...el.querySelectorAll('[data-testid="series-legend"]')].map((l) =>
        textOf(l as HTMLElement),
      ),
    ).toEqual(['Lindy', 'Balboa']);
    // Solid and hatched, whatever the colour.
    expect(textOf(el.querySelector('[data-testid="value-legend"]') as HTMLElement)).toBe(
      'Enrolled',
    );
    const first = [...el.querySelectorAll('svg path[data-segment]')]
      .slice(0, 3)
      .map((p) => [p.getAttribute('data-segment'), [...p.classList].sort().join(' ')]);
    // From the baseline: Lindy, Balboa, then Lindy's forecast.
    expect(first).toEqual([
      ['1-v', 's-fill series-0'],
      ['2-v', 's-fill series-1'],
      ['1-x', 's-stroke series-0'],
    ]);
    expect(el.querySelector('pattern.series-0')).not.toBeNull();
    el.querySelectorAll('rect[fill="transparent"]')[0].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    const tip = textOf(el.querySelector('[data-testid="bar-tooltip"]') as HTMLElement);
    expect(tip).toContain('Lindy: 250');
    expect(tip).toContain('Balboa: 100');
    expect(tip).not.toContain('Shag');
    // Series without a colour of their own take the palette's.
    expect(el.querySelector<HTMLElement>('path.series-0')!.style.getPropertyValue('--series')).toBe(
      '',
    );
    const rows = [...el.querySelectorAll('tbody tr')].map((r) => textOf(r as HTMLElement));
    expect(rows[1]).toContain('Balboa: 0');
  });

  it('follows the width of its box and stops watching when removed', async () => {
    const { el, fixture } = await render();
    Object.defineProperty(el.querySelector('div.relative')!, 'clientWidth', {
      value: 300,
      configurable: true,
    });
    observed!();
    fixture.detectChanges();
    expect(el.querySelector('svg')!.getAttribute('width')).toBe('300');
    // Narrow: every other label, and always the marked one.
    Object.defineProperty(el.querySelector('div.relative')!, 'clientWidth', {
      value: 150,
      configurable: true,
    });
    observed!();
    fixture.detectChanges();
    const labels = [...el.querySelectorAll('svg text')].map((t) => t.textContent!.trim());
    expect(labels).toContain('Jan');
    expect(labels).toContain('Feb');
    expect(labels).toContain('Mar');
    expect(labels).not.toContain('Apr');
    fixture.destroy();
    expect(disconnect).toHaveBeenCalled();
  });

  it("uses a series' own colour, such as a school's discipline colour, for its parts", async () => {
    TestBed.configureTestingModule({ imports: [OwnColourHost] });
    const fixture = TestBed.createComponent(OwnColourHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const own = (sel: string) =>
      el.querySelector<HTMLElement>(sel)!.style.getPropertyValue('--series');
    expect(own('path.series-0.s-fill')).toBe('#123456');
    expect(own('path.series-0.s-stroke')).toBe('#123456');
    expect(own('pattern.series-0')).toBe('#123456');
    expect(own('[data-testid="series-legend"] .series-0')).toBe('#123456');
    expect(own('path.series-1')).toBe('');
  });
});
