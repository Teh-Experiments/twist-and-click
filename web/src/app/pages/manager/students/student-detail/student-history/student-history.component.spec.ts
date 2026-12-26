import { TestBed } from '@angular/core/testing';
import { Enrolment } from '../../../../../core/school.model';
import { absence, enrolment, session } from '../../../../../../testing/fixtures';
import { myLevels } from '../../../../../../testing/progress.fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../../../testing/providers';
import { PastTerm, splitHistory } from '../student-detail.utils';
import { StudentHistoryComponent } from './student-history.component';

describe('StudentHistoryComponent', () => {
  const summer = { id: 6, name: 'Summer', starts_on: '2026-06-01', ends_on: '2026-08-31' };
  const spring = { id: 5, name: 'Spring', starts_on: '2026-03-01', ends_on: '2026-05-31' };
  const inSummer = (id: number, late: boolean) =>
    absence({ id, late, session: session({ term_id: 6, date: '2026-07-07' }) });
  const past = splitHistory(
    [
      enrolment({ id: 5, term_id: 6, term: summer }),
      enrolment({ id: 9, term_id: 5, term: spring }),
    ],
    [inSummer(61, true), inSummer(62, false)],
    '2026-12-21',
  ).past;

  function render(terms: PastTerm[] = past, levels = myLevels().styles) {
    TestBed.configureTestingModule({
      imports: [StudentHistoryComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(StudentHistoryComponent);
    fixture.componentRef.setInput('terms', terms);
    fixture.componentRef.setInput('levels', levels);
    const removed: Enrolment[] = [];
    fixture.componentInstance.remove.subscribe((e) => removed.push(e));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      removed,
      terms: [...el.querySelectorAll<HTMLElement>('[data-testid=past-term]')],
      paths: [...el.querySelectorAll<HTMLElement>('[data-testid=level-path]')],
    };
  }

  it('lists the levels each role went through in each style', () => {
    const { paths } = render();
    expect(paths.length).toBe(3);
    expect(textOf(paths[0])).toMatch(/Lindy hop\s*· roles\.leader/);
    const steps = [...paths[0].querySelectorAll<HTMLElement>('ol > li')];
    expect(steps.map((s) => s.getAttribute('aria-current'))).toEqual([null, 'step']);
    expect(textOf(steps[0])).toMatch(/Beginners/);
    expect(textOf(steps[1])).toMatch(/Advanced\s*levels\.since/);
    // A role with a single level is a path of one; a style alone names no role.
    expect(paths[1].querySelectorAll('ol > li').length).toBe(1);
    expect(textOf(paths[2])).not.toContain('roles.');
  });

  it('shows each earlier term, the latest first, with its classes and a link to its statistics', () => {
    const { terms, removed } = render();
    expect(terms.map((t) => textOf(t.querySelector<HTMLElement>('p')!))).toEqual([
      expect.stringContaining('Summer'),
      expect.stringContaining('Spring'),
    ]);
    expect(terms[0].querySelectorAll('[data-testid=student-class]').length).toBe(1);
    expect(terms[0].querySelector('a')!.getAttribute('href')).toBe('/?tab=stats&term=6');
    clickButton(terms[1], 'enrolments.deleteEnded');
    expect(removed.map((e) => e.id)).toEqual([9]);
  });

  it('folds the notices of a term, and says when there were none', () => {
    const { terms } = render();
    const folded = terms[0].querySelector<HTMLElement>('[data-testid=past-absences]')!;
    expect(textOf(folded.querySelector<HTMLElement>('summary')!)).toMatch(
      /students\.history\.absences\.other\s*· students\.history\.late/,
    );
    expect(folded.querySelectorAll('app-absence-list li').length).toBe(2);
    expect(textOf(terms[1])).toContain('students.history.noAbsences');
    expect(terms[1].querySelector('[data-testid=past-absences]')).toBeNull();
  });

  it('says so when there is nothing before, and draws no levels without any', () => {
    const { el, terms, paths } = render([], []);
    expect(terms.length).toBe(0);
    expect(paths.length).toBe(0);
    expect(el.querySelector('[data-testid=level-paths]')).toBeNull();
    expect(textOf(el)).toContain('students.history.empty');
  });
});
