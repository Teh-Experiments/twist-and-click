import { TestBed } from '@angular/core/testing';
import { progress } from '../../../../../testing/progress.fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { PersonalBestsComponent } from './personal-bests.component';

describe('PersonalBestsComponent', () => {
  function render(bests = progress().bests, extra: unknown[] = []) {
    TestBed.configureTestingModule({
      imports: [PersonalBestsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(PersonalBestsComponent);
    fixture.componentRef.setInput('bests', bests);
    fixture.componentRef.setInput('extra', extra);
    fixture.detectChanges();
    return [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-testid=best]'),
    ].map((r) => textOf(r).trim());
  }

  it('lists since when, the totals, the busiest week and the best term', () => {
    expect(render()).toEqual([
      'progress.bests.sinceseptiembre de 2026',
      'progress.bests.totalprogress.classes.other40,5 h',
      'progress.bests.busiestWeekprogress.classes.otherprogress.weekOf',
      'progress.bests.bestTermAutumnprogress.bests.ofClasses',
    ]);
  });

  it('adds marks from elsewhere after the totals', () => {
    const rows = render(progress().bests, [
      { icon: 'iconoirFlash', label: 'Longest run', value: '9 weeks', note: '' },
    ]);
    expect(rows[2]).toBe('Longest run9 weeks');
    expect(rows.length).toBe(5);
  });

  it('shows only the totals before the first class', () => {
    expect(
      render({ since: null, danced: 0, minutes: 0, busiest_week: null, best_term: null }),
    ).toEqual(['progress.bests.totalprogress.classes.other0 min']);
  });
});
