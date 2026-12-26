import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LineChartComponent, LinePoint } from './line-chart.component';
import { textOf } from '../../../../testing/providers';

@Component({
  imports: [LineChartComponent],
  template: `<app-line-chart
    [points]="points()"
    caption="Attendance"
    locale="en"
    lineLabel="Attendance"
    barLabel="Open spots"
    [selectable]="selectable()"
    (pick)="picked.push($event)"
  />`,
})
class Host {
  picked: LinePoint[] = [];
  points = signal<LinePoint[]>([
    { label: '1 Dec', value: 0.9, detail: '3 classes' },
    { label: '8 Dec', value: null },
    { label: '15 Dec', value: 0.5 },
    { label: '22 Dec', value: 0.75 },
  ]);
  selectable = signal(false);
}

describe('LineChartComponent', () => {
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

  it('lists every value in a table for screen readers', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('tbody tr')].map((r) => textOf(r as HTMLElement).trim());
    expect(rows[0]).toContain('90%');
    expect(rows[0]).toContain('3 classes');
    expect(rows[1]).toContain('—');
    expect(textOf(el)).toContain('Attendance');
  });

  it('breaks the line where a value is missing', async () => {
    const { el } = await render();
    const d = el.querySelector('path')!.getAttribute('d')!;
    expect(d.match(/M/g)!.length).toBe(2);
    expect(el.querySelectorAll('circle').length).toBe(3);
  });

  it('shows the value of the point under the pointer', async () => {
    const { el, fixture } = await render();
    const zones = el.querySelectorAll('rect');
    zones[0].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    expect(textOf(el)).toContain('1 Dec');
    zones[1].dispatchEvent(new Event('pointermove'));
    fixture.detectChanges();
    zones[2].dispatchEvent(new Event('pointermove'));
    fixture.detectChanges();
    expect(el.querySelector('.absolute')!.textContent).toContain('50%');
    el.querySelector('div')!.dispatchEvent(new Event('pointerleave'));
    fixture.detectChanges();
    expect(el.querySelector('.absolute')).toBeNull();
  });

  it('follows the width of its box and stops watching when removed', async () => {
    const { el, fixture } = await render();
    Object.defineProperty(el.querySelector('div')!, 'clientWidth', { value: 300 });
    observed!();
    fixture.detectChanges();
    expect(el.querySelector('svg')!.getAttribute('width')).toBe('300');
    fixture.destroy();
    expect(disconnect).toHaveBeenCalled();
  });

  it('centres a single point', async () => {
    TestBed.configureTestingModule({ imports: [Host] });
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.points.set([{ label: 'Only', value: 1 }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('circle').length).toBe(1);
  });

  it('picks out a marked point with a dashed line and a ring, and always labels it', async () => {
    const { fixture, el } = await render();
    expect(el.querySelectorAll('line[stroke-dasharray="3 3"]').length).toBe(0);
    fixture.componentInstance.points.update((pts) =>
      pts.map((p, i) => ({ ...p, marked: i === 2 })),
    );
    fixture.detectChanges();
    expect(el.querySelectorAll('line[stroke-dasharray="3 3"]').length).toBe(1);
    expect(el.querySelectorAll('circle[r="9"]').length).toBe(1);
    expect(el.querySelector('text.font-semibold')!.textContent!.trim()).toBe('15 Dec');
  });

  it('draws counts as bars with a legend only when one is above zero', async () => {
    const { fixture, el } = await render();
    expect(el.querySelectorAll('rect.fill-peach-strong').length).toBe(0);
    expect(textOf(el)).not.toContain('Open spots');
    fixture.componentInstance.points.update((pts) =>
      pts.map((p, i) => ({ ...p, bar: [2, 1, 0, null][i] })),
    );
    fixture.detectChanges();
    const bars = el.querySelectorAll<SVGRectElement>('rect.fill-peach-strong');
    expect(bars.length).toBe(2);
    // The biggest count is the tallest bar.
    expect(Number(bars[0].getAttribute('height'))).toBeGreaterThan(
      Number(bars[1].getAttribute('height')),
    );
    expect(textOf(el)).toContain('Open spots: 2');
    // The bars sit in their own strip below the line's 0 %, never against the % axis.
    const svg = el.querySelector('svg')!;
    expect(Number(svg.getAttribute('height'))).toBeGreaterThan(200);
    const zero = [...el.querySelectorAll<SVGTextElement>('text')].find(
      (t) => t.textContent!.trim() === '0%',
    )!;
    const strip = el.querySelector<SVGLineElement>('[data-testid="bar-strip"]')!;
    expect(Number(strip.getAttribute('y1'))).toBeGreaterThan(Number(zero.getAttribute('y')));
    for (const b of bars) {
      expect(Number(b.getAttribute('y'))).toBeGreaterThan(Number(zero.getAttribute('y')));
    }
    // A week with spots but no attendance still has a tooltip.
    const zones = el.querySelectorAll('rect[fill="transparent"]');
    zones[1].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    expect(el.querySelector('.absolute')!.textContent).toContain('8 Dec');
  });

  it('hands back a clicked point when selectable, but not the marked one', async () => {
    const { fixture, el } = await render();
    const host = fixture.componentInstance;
    host.points.update((pts) => pts.map((p, i) => ({ ...p, id: i + 10, marked: i === 0 })));
    fixture.detectChanges();
    const zones = () => el.querySelectorAll<SVGRectElement>('rect[fill="transparent"]');
    zones()[2].dispatchEvent(new Event('click'));
    expect(host.picked).toEqual([]);
    host.selectable.set(true);
    fixture.detectChanges();
    expect(zones()[2].classList).toContain('cursor-pointer');
    zones()[2].dispatchEvent(new Event('click'));
    zones()[0].dispatchEvent(new Event('click'));
    expect(host.picked.map((p) => p.id)).toEqual([12]);
  });
});
