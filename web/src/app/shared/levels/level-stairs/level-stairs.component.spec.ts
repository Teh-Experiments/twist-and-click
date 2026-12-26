import { TestBed } from '@angular/core/testing';
import { LevelStairsComponent } from './level-stairs.component';

describe('LevelStairsComponent', () => {
  function render(steps: number, reached: number, small = false) {
    const fixture = TestBed.createComponent(LevelStairsComponent);
    fixture.componentRef.setInput('steps', steps);
    fixture.componentRef.setInput('reached', reached);
    fixture.componentRef.setInput('small', small);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { el, bars: [...el.querySelectorAll<HTMLElement>('.step')] };
  }

  it('draws a step per level, each taller, filled up to the one reached', () => {
    const { el, bars } = render(4, 3);
    expect(bars.map((b) => b.dataset['state'])).toEqual(['done', 'done', 'here', 'ahead']);
    const heights = bars.map((b) => parseFloat(b.style.height));
    expect(heights[0]).toBe(34);
    expect(heights[3]).toBe(100);
    expect([...heights].sort((a, b) => a - b)).toEqual(heights);
    // Only a drawing: the text beside it says the level.
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws a single full step for a style with one level', () => {
    const { bars } = render(1, 1);
    expect(bars.map((b) => [b.dataset['state'], b.style.height])).toEqual([['here', '100%']]);
    TestBed.resetTestingModule();
    // A style without levels still draws one.
    expect(render(0, 1).bars.length).toBe(1);
  });

  it('comes in a small size for a line of text', () => {
    const { el } = render(4, 2, true);
    expect(el.dataset['small']).toBe('true');
    expect(el.className).toContain('h-6');
    // As wide as its steps, however many: no fixed width for them to spill out of.
    expect(el.className).not.toMatch(/\bw-/);
    TestBed.resetTestingModule();
    const big = render(4, 2).el;
    expect(big.dataset['small']).toBeUndefined();
    expect(big.className).toContain('h-14');
  });
});
