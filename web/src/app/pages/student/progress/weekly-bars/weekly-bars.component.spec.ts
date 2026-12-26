import { TestBed } from '@angular/core/testing';
import { progress } from '../../../../../testing/progress.fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { WeeklyBarsComponent } from './weekly-bars.component';

describe('WeeklyBarsComponent', () => {
  it('draws a column per week, stacked by dance style, with its number', () => {
    TestBed.configureTestingModule({
      imports: [WeeklyBarsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(WeeklyBarsComponent);
    fixture.componentRef.setInput('weeks', progress().weeks);
    fixture.componentRef.setInput('styles', progress().styles);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const bars = [...el.querySelectorAll<HTMLElement>('[data-testid=week-bar]')];
    expect(bars.length).toBe(4);
    expect(bars.map((b) => b.textContent!.trim())).toEqual(['', '4', '1', '']);
    const pieces = [...bars[1].querySelectorAll<HTMLElement>('.tint')];
    expect(pieces.map((p) => p.style.height)).toEqual(['25%', '50%', '25%']);
    expect(pieces[0].className).toContain('bg-primary');
    expect(pieces[1].className).toContain('bg-(--tint-fill)');
    // Each week in words, with its styles by name: the tooltip, and a list for screen readers.
    const words = [...el.querySelectorAll<HTMLElement>('ul.sr-only li')].map((li) => textOf(li));
    expect(words[1]).toBe(
      'progress.weekOf: progress.classes.other (progress.legend.recovery 1, Lindy hop 2, Balboa 1)',
    );
    expect(words[2]).toMatch(/^progress.weekOf: progress.classes.one \(.+ 1\)$/);
    expect(words[0]).toBe('progress.weekOf: progress.classes.other');
  });
});
